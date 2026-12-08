using UnityEngine;

namespace BJKIT.BoardGame
{
    /// The gold gem floating over a special node: turns and bobs (play mode and the web build only, so the
    /// scene is not changed while editing).
    public class SpecialFlair : MonoBehaviour
    {
        public float spin = 60f, bob = 0.35f, bobSpeed = 1.4f;
        [Tooltip("A team standing this close (m, flat) makes the gem shrink away so it does not cover the team's picture.")]
        public float clearRadius = 4f;
        Vector3 home, size; float phase, shown = 1f;
        Transform beam;

        void Start()
        {
            home = transform.localPosition; size = transform.localScale; phase = transform.position.x * 0.37f;
            if (transform.parent) beam = transform.parent.Find("Beam");
        }

        void Update()
        {
            // the gem (and the light column) shrink away while a team stands on the special, and come back when it leaves
            float want = BoardTeams.TeamNear(transform.position, clearRadius) ? 0f : 1f;
            shown = Mathf.MoveTowards(shown, want, Time.deltaTime * 2.5f);
            float k = Mathf.SmoothStep(0f, 1f, shown);
            transform.localScale = size * k;
            if (beam) beam.gameObject.SetActive(k > 0.02f);
            transform.localRotation = Quaternion.Euler(0f, Time.time * spin, 0f);
            transform.localPosition = home + Vector3.up * (Mathf.Sin(Time.time * bobSpeed + phase) * bob + (1f - k) * 3f);
        }
    }
}
