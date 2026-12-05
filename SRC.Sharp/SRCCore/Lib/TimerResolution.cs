using System;
using System.Runtime.InteropServices;

namespace SRCCore.Lib
{
    /// <summary>
    /// Windows のタイマーの分解能を上げる（元の SRC の SRC.bas が起動時に timeBeginPeriod(1)、終了時に timeEndPeriod(1) を呼ぶのと同じ）。
    /// 上げないと、Windows の既定の刻みでしか眠りから覚めず、Wait 0.2（20ms）のような短い待ちが要求より長くなることがある。
    /// 目的は 1ms。端末が 1ms を受け付けないときは <c>timeGetDevCaps</c> の範囲（wPeriodMin 以上、wPeriodMax 以下）に丸める。
    /// <see cref="End"/> は <see cref="Begin"/> が渡したのと同じ値で timeEndPeriod を呼ぶ。
    /// Windows 10 2004 以降はプロセスごとの設定なので、画面を出すアプリが起動時に呼ぶ。
    /// Windows 以外では何もしない。
    /// </summary>
    public static class TimerResolution
    {
        private const uint TargetPeriodMillis = 1;
        private static readonly object sync = new object();
        private static int count;
        private static uint period;

        [StructLayout(LayoutKind.Sequential)]
        private struct TimeCaps
        {
            public uint wPeriodMin;
            public uint wPeriodMax;
        }

        [DllImport("winmm.dll", EntryPoint = "timeGetDevCaps")]
        private static extern uint TimeGetDevCaps(ref TimeCaps ptc, uint cbtc);

        [DllImport("winmm.dll", EntryPoint = "timeBeginPeriod")]
        private static extern uint TimeBeginPeriod(uint uPeriod);

        [DllImport("winmm.dll", EntryPoint = "timeEndPeriod")]
        private static extern uint TimeEndPeriod(uint uPeriod);

        /// <summary>
        /// 分解能を上げる。<see cref="End"/> と組にする。上げられたら true（Windows 以外や失敗は false で、何も起きない）
        /// </summary>
        public static bool Begin()
        {
            if (!RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
            {
                return false;
            }
            lock (sync)
            {
                try
                {
                    var requested = period;
                    if (count == 0)
                    {
                        var caps = new TimeCaps();
                        if (TimeGetDevCaps(ref caps, (uint)Marshal.SizeOf<TimeCaps>()) != 0)
                        {
                            return false;
                        }
                        if (caps.wPeriodMax == 0 || caps.wPeriodMin > caps.wPeriodMax)
                        {
                            return false;
                        }
                        requested = TargetPeriodMillis;
                        if (requested < caps.wPeriodMin)
                        {
                            requested = caps.wPeriodMin;
                        }
                        if (requested > caps.wPeriodMax)
                        {
                            requested = caps.wPeriodMax;
                        }
                    }
                    if (TimeBeginPeriod(requested) != 0)
                    {
                        return false;
                    }
                    period = requested;
                    count++;
                    return true;
                }
                catch (Exception ex) when (ex is DllNotFoundException || ex is EntryPointNotFoundException)
                {
                    return false;
                }
            }
        }

        /// <summary><see cref="Begin"/> で上げた分解能を、同じ値で戻す</summary>
        public static void End()
        {
            lock (sync)
            {
                if (count <= 0)
                {
                    return;
                }
                var requested = period;
                count--;
                if (count == 0)
                {
                    period = 0;
                }
                try
                {
                    TimeEndPeriod(requested);
                }
                catch (Exception ex) when (ex is DllNotFoundException || ex is EntryPointNotFoundException)
                {
                }
            }
        }
    }
}
