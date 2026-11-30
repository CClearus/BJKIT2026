using UnityEngine;

namespace BJKIT.BoardGame
{
    /// The mountain range over the mine tunnel (built by Tools → Board → Build Mine Mountain).
    /// From the web page: boardGame.SendMessage('Mine Mountain', 'OpenMine') / 'CloseMine'.
    public class MineMountain : MonoBehaviour
    {
        public MinePortal[] portals;

        public void OpenMine() => SetOpen(true);
        public void CloseMine() => SetOpen(false);

        public void SetOpen(bool open)
        {
            if (portals == null) return;
            foreach (var p in portals) if (p) p.SetOpen(open);
        }
    }
}
