// InfoDesk 바탕화면 도우미
// 사용법: wallpaper-helper.exe <HWND> [--input]
//  - 주어진 창을 바탕화면 아이콘 "뒤" 레이어에 붙인다.
//    Windows 10 / 11 (WorkerW 방식)과 Windows 11 24H2+ (Progman 자식 방식)를 모두 지원.
//  - --input : 바탕화면이 보이는 곳에서의 마우스 동작(이동/클릭/휠)을 표준출력으로 알려준다.
//              (바탕화면 아이콘 위 클릭은 제외 → 아이콘은 평소처럼 동작)
//      M x y        마우스 이동 (물리 화면 좌표)
//      D x y        왼쪽 버튼 누름
//      U x y        왼쪽 버튼 뗌
//      W x y delta  휠 (120 = 한 칸 위로)
//      L            바탕화면 밖으로 나감
//  - 표준 입력이 닫히거나(=InfoDesk 종료) 대상 창이 사라지면 원래대로 되돌리고 종료.
using System;
using System.Collections.Concurrent;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class WallpaperHelper
{
    delegate bool EnumProc(IntPtr hwnd, IntPtr lParam);
    delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct MSLLHOOKSTRUCT { public POINT pt; public uint mouseData, flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam, lParam; public uint time; public POINT pt; }

    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string name);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string name);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
    [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr child, IntPtr parent);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern int MapWindowPoints(IntPtr from, IntPtr to, ref RECT r, int n);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr h, int index);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr(IntPtr h, int index, IntPtr value);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SystemParametersInfo(uint action, uint param, StringBuilder value, uint winIni);
    // 마우스 훅
    [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, LowLevelMouseProc fn, IntPtr mod, uint thread);
    [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern int GetMessage(out MSG msg, IntPtr h, uint min, uint max);
    [DllImport("user32.dll")] static extern bool PostThreadMessage(uint thread, uint msg, IntPtr w, IntPtr l);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT p);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder sb, int max);
    [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr h, ref POINT p);
    // 바탕화면 아이콘 판정 (탐색기 프로세스 메모리에 질의)
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll")] static extern IntPtr VirtualAllocEx(IntPtr proc, IntPtr addr, UIntPtr size, uint type, uint protect);
    [DllImport("kernel32.dll")] static extern bool WriteProcessMemory(IntPtr proc, IntPtr addr, byte[] buf, int size, out IntPtr written);

    const int GWL_STYLE = -16, GWL_EXSTYLE = -20;
    const long WS_POPUP = 0x80000000L, WS_CHILD = 0x40000000L, WS_EX_LAYERED = 0x80000L;
    const uint SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOZORDER = 0x4, SWP_NOACTIVATE = 0x10, SWP_SHOWWINDOW = 0x40;

    static IntPtr target;
    static volatile bool stop;

    static void Say(string s) { try { Console.WriteLine(s); Console.Out.Flush(); } catch { stop = true; } }

    static int Main(string[] args)
    {
        if (args.Length < 1) { Say("FAIL usage"); return 2; }
        long raw;
        if (!long.TryParse(args[0], out raw)) { Say("FAIL bad-hwnd"); return 2; }
        target = new IntPtr(raw);
        bool input = Array.IndexOf(args, "--input") >= 0;

        // 다중 모니터 / 배율(DPI)이 달라도 좌표가 맞도록 Per-Monitor V2 → 실패 시 System DPI
        try { if (!SetProcessDpiAwarenessContext(new IntPtr(-4))) SetProcessDPIAware(); }
        catch { try { SetProcessDPIAware(); } catch { } }

        if (!IsWindow(target)) { Say("FAIL no-window"); return 1; }

        string mode;
        IntPtr parent = Attach(target, out mode);
        if (parent == IntPtr.Zero) { Say("FAIL " + mode); return 1; }
        Say("OK " + mode);

        // InfoDesk 가 종료되면(표준입력 EOF) 정리
        var reader = new Thread(() => { try { while (Console.In.Read() != -1) { } } catch { } stop = true; });
        reader.IsBackground = true;
        reader.Start();

        Thread hookThread = null, worker = null;
        if (input)
        {
            hookThread = new Thread(HookLoop); hookThread.IsBackground = true; hookThread.Start();
            worker = new Thread(Worker); worker.IsBackground = true; worker.Start();
        }

        while (!stop && IsWindow(target)) Thread.Sleep(500);
        stop = true;
        if (hookThreadId != 0) PostThreadMessage(hookThreadId, 0x0012 /* WM_QUIT */, IntPtr.Zero, IntPtr.Zero);

        // WorkerW 방식은 마지막 화면이 남으므로 원래 배경화면을 다시 그리게 한다
        if (mode == "workerw") RefreshWallpaper();
        return 0;
    }

    /* ======================= 마우스 전달 ======================= */
    struct Ev { public int msg, x, y, data; }
    static readonly BlockingCollection<Ev> queue = new BlockingCollection<Ev>();
    static LowLevelMouseProc hookProc; // GC 방지
    static IntPtr hook;
    static uint hookThreadId;
    static volatile int moveX, moveY;
    static volatile bool moved;

    static void HookLoop()
    {
        hookThreadId = GetCurrentThreadId();
        hookProc = HookCb;
        hook = SetWindowsHookEx(14 /* WH_MOUSE_LL */, hookProc, GetModuleHandle(null), 0);
        Say(hook == IntPtr.Zero ? "INPUT fail" : "INPUT on");
        MSG m;
        while (!stop && GetMessage(out m, IntPtr.Zero, 0, 0) > 0) { }
        if (hook != IntPtr.Zero) UnhookWindowsHookEx(hook);
    }

    // 훅 콜백은 아주 빨리 돌아와야 하므로 기록만 하고 처리는 Worker 에서
    static IntPtr HookCb(int code, IntPtr w, IntPtr l)
    {
        if (code >= 0)
        {
            var s = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(l, typeof(MSLLHOOKSTRUCT));
            int msg = w.ToInt32();
            if (msg == 0x0200) { moveX = s.pt.X; moveY = s.pt.Y; moved = true; }
            else if (msg == 0x0201 || msg == 0x0202 || msg == 0x020A)
                queue.Add(new Ev { msg = msg, x = s.pt.X, y = s.pt.Y, data = (short)(s.mouseData >> 16) });
        }
        return CallNextHookEx(IntPtr.Zero, code, w, l);
    }

    static bool inside, pressed;
    static int lastX = int.MinValue, lastY = int.MinValue;

    static void Worker()
    {
        while (!stop)
        {
            Ev e;
            bool got = queue.TryTake(out e, 16);
            FlushMove();
            if (!got) continue;
            try
            {
                IntPtr h;
                if (e.msg == 0x0201) // 누름
                {
                    if (OnDesktop(e.x, e.y, out h) && !OnIcon(h, e.x, e.y)) { pressed = true; Say("D " + e.x + " " + e.y); }
                }
                else if (e.msg == 0x0202) // 뗌
                {
                    if (pressed) { pressed = false; Say("U " + e.x + " " + e.y); }
                }
                else if (e.msg == 0x020A) // 휠
                {
                    if (OnDesktop(e.x, e.y, out h)) Say("W " + e.x + " " + e.y + " " + e.data);
                }
            }
            catch { }
        }
    }

    static void FlushMove()
    {
        if (!moved) return;
        moved = false;
        int x = moveX, y = moveY;
        if (x == lastX && y == lastY) return;
        lastX = x; lastY = y;
        IntPtr h;
        if (pressed || OnDesktop(x, y, out h)) { inside = true; Say("M " + x + " " + y); }
        else if (inside) { inside = false; Say("L"); }
    }

    static string ClassOf(IntPtr h)
    {
        var sb = new StringBuilder(64);
        GetClassName(h, sb, 64);
        return sb.ToString();
    }

    // 그 지점에 바탕화면(아이콘 레이어 포함)이 보이는가? 다른 창이나 작업표시줄이면 false
    static bool OnDesktop(int x, int y, out IntPtr h)
    {
        h = WindowFromPoint(new POINT { X = x, Y = y });
        if (h == IntPtr.Zero) return false;
        if (h == target) return true;
        string root = ClassOf(GetAncestor(h, 2 /* GA_ROOT */));
        return root == "Progman" || root == "WorkerW";
    }

    // 바탕화면 아이콘 위인가? (아이콘 클릭은 탐색기에 맡김)
    static uint lvPid;
    static IntPtr lvProc = IntPtr.Zero, lvMem = IntPtr.Zero;
    static bool OnIcon(IntPtr lv, int x, int y)
    {
        try
        {
            if (lv == IntPtr.Zero || ClassOf(lv) != "SysListView32") return false;
            uint pid;
            GetWindowThreadProcessId(lv, out pid);
            if (pid != lvPid || lvMem == IntPtr.Zero)
            {
                lvPid = pid;
                lvProc = OpenProcess(0x0008 | 0x0010 | 0x0020, false, pid); // VM_OPERATION | VM_READ | VM_WRITE
                lvMem = lvProc == IntPtr.Zero ? IntPtr.Zero : VirtualAllocEx(lvProc, IntPtr.Zero, (UIntPtr)64, 0x3000, 0x04);
            }
            if (lvMem == IntPtr.Zero) return false;
            var p = new POINT { X = x, Y = y };
            ScreenToClient(lv, ref p);
            var buf = new byte[24]; // LVHITTESTINFO
            BitConverter.GetBytes(p.X).CopyTo(buf, 0);
            BitConverter.GetBytes(p.Y).CopyTo(buf, 4);
            IntPtr written, res;
            WriteProcessMemory(lvProc, lvMem, buf, buf.Length, out written);
            SendMessageTimeout(lv, 0x1012 /* LVM_HITTEST */, IntPtr.Zero, lvMem, 0x2 /* SMTO_ABORTIFHUNG */, 200, out res);
            return (int)res.ToInt64() >= 0;
        }
        catch { return false; }
    }

    /* ======================= 바탕화면 부착 ======================= */
    static void MakeChild(IntPtr hwnd, bool layered)
    {
        long style = GetWindowLongPtr(hwnd, GWL_STYLE).ToInt64();
        style = (style & ~WS_POPUP) | WS_CHILD;
        SetWindowLongPtr(hwnd, GWL_STYLE, new IntPtr(style));
        if (layered)
        {
            long ex = GetWindowLongPtr(hwnd, GWL_EXSTYLE).ToInt64() | WS_EX_LAYERED;
            SetWindowLongPtr(hwnd, GWL_EXSTYLE, new IntPtr(ex));
            SetLayeredWindowAttributes(hwnd, 0, 255, 2 /* LWA_ALPHA */);
        }
    }

    static IntPtr Attach(IntPtr hwnd, out string mode)
    {
        IntPtr progman = FindWindow("Progman", null);
        if (progman == IntPtr.Zero) { mode = "no-progman"; return IntPtr.Zero; }

        // Progman 에게 WorkerW(배경 레이어) 생성을 요청
        IntPtr res;
        SendMessageTimeout(progman, 0x052C, new IntPtr(0xD), new IntPtr(0x1), 0, 1000, out res);
        SendMessageTimeout(progman, 0x052C, IntPtr.Zero, IntPtr.Zero, 0, 1000, out res);
        Thread.Sleep(250);

        RECT rc;
        GetWindowRect(hwnd, out rc);
        int w = rc.R - rc.L, h = rc.B - rc.T;

        // ── Windows 11 24H2 이상: 아이콘(SHELLDLL_DefView)과 WorkerW 가 Progman 의 자식 ──
        IntPtr defView = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
        if (defView != IntPtr.Zero)
        {
            IntPtr innerWorker = FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
            MakeChild(hwnd, true);
            SetParent(hwnd, progman);
            MapWindowPoints(IntPtr.Zero, progman, ref rc, 2);
            SetWindowPos(hwnd, defView, rc.L, rc.T, w, h, SWP_NOACTIVATE | SWP_SHOWWINDOW);
            if (innerWorker != IntPtr.Zero)
                SetWindowPos(innerWorker, hwnd, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            mode = "progman";
            return progman;
        }

        // ── Windows 10 / 11 (23H2 이하): 아이콘을 가진 창 다음의 WorkerW ──
        IntPtr workerw = IntPtr.Zero;
        EnumWindows((top, l) =>
        {
            if (FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero)
                workerw = FindWindowEx(IntPtr.Zero, top, "WorkerW", null);
            return true;
        }, IntPtr.Zero);

        if (workerw == IntPtr.Zero) { mode = "no-workerw"; return IntPtr.Zero; }

        MakeChild(hwnd, false);
        SetParent(hwnd, workerw);
        MapWindowPoints(IntPtr.Zero, workerw, ref rc, 2);
        SetWindowPos(hwnd, IntPtr.Zero, rc.L, rc.T, w, h, SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW);
        mode = "workerw";
        return workerw;
    }

    static void RefreshWallpaper()
    {
        var sb = new StringBuilder(520);
        if (SystemParametersInfo(0x0073 /* SPI_GETDESKWALLPAPER */, 520, sb, 0))
            SystemParametersInfo(0x0014 /* SPI_SETDESKWALLPAPER */, 0, sb, 0);
    }
}
