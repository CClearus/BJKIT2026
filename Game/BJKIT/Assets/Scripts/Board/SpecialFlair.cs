using UnityEngine;

namespace BJKIT.BoardGame
{
    /// The gold gem floating over a special node: turns and bobs (play mode and the web build only, so the
    /// scene is not changed while editing).
    public class SpecialFlair : MonoBehaviour
    {
        public float spin = 60f, bob = 0.35f, bobSpeed = 1.4f;
        Vector3 home; float phase;

        void Start() { home = transform.localPosition; phase = transform.position.x * 0.37f; }

        void Update()
        {
            transform.localRotation = Quaternion.Euler(0f, Time.time * spin, 0f);
            transform.localPosition = home + Vector3.up * (Mathf.Sin(Time.time * bobSpeed + phase) * bob);
        }
    }
}
