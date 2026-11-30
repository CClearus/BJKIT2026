using UnityEngine;

namespace BJKIT.BoardGame
{
    /// A mine mouth in the mountain. Boarded up (sealedParts) until the mine opens (openParts).
    public class MinePortal : MonoBehaviour
    {
        public bool open;
        public GameObject sealedParts;
        public GameObject openParts;

        void Awake() => Apply();

        public void SetOpen(bool value)
        {
            open = value;
            Apply();
        }

        void Apply()
        {
            if (sealedParts) sealedParts.SetActive(!open);
            if (openParts) openParts.SetActive(open);
        }

#if UNITY_EDITOR
        // Toggling "open" in the Inspector shows the other state (SetActive is not allowed inside OnValidate itself).
        void OnValidate() => UnityEditor.EditorApplication.delayCall += () => { if (this) Apply(); };
#endif
    }
}
