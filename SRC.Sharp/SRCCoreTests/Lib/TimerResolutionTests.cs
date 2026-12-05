using Microsoft.VisualStudio.TestTools.UnitTesting;
using System.Runtime.InteropServices;

namespace SRCCore.Lib.Tests
{
    /// <summary>
    /// TimerResolution（元の SRC の timeBeginPeriod / timeEndPeriod）のテスト。
    /// 実際に分解能が上がるかは Windows でしか確かめられないので、Windows では Begin が成功すること、
    /// それ以外では何もしないこと、Begin と End の組が何度呼んでも落ちないことを見る。
    /// </summary>
    [TestClass]
    public class TimerResolutionTests
    {
        [TestMethod]
        public void BeginEnd_DoesNotThrow_AndOnlyRaisesOnWindows()
        {
            var raised = false;
            var raisedAgain = false;
            try
            {
                raised = TimerResolution.Begin();
                raisedAgain = TimerResolution.Begin();
                Assert.AreEqual(raised, raisedAgain);
                if (RuntimeInformation.IsOSPlatform(OSPlatform.Windows))
                {
                    Assert.IsTrue(raised);
                }
                else
                {
                    Assert.IsFalse(raised);
                }
            }
            finally
            {
                if (raised)
                {
                    TimerResolution.End();
                }
                if (raisedAgain)
                {
                    TimerResolution.End();
                }
                // 余分な End は何もしない
                TimerResolution.End();
            }
        }
    }
}
