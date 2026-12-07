using UnityEngine;

namespace BJKIT.BoardGame
{
    // A moored boat riding one swell that rolls in from the open sea. The sea height is sampled under the bow, the stern
    // and both sides, so the boat heaves, pitches and rolls from the real slope under it: a long boat rides over chop
    // that rocks a dinghy, and the swell reaches boats one after another. Wave speed follows deep-water physics
    // (omega = sqrt(g k)), the hull answers through a damped spring (it has weight), and it swings slowly on its line.
    // The sea mesh itself is flat; the heights are small enough that the waterline still reads.
    public class BoatFloat : MonoBehaviour
    {
        public float length = 7.6f, beam = 2.3f;   // along local X (bow = -X) and local Z
        public float lag = 0.45f;                  // seconds the hull takes to follow the water (heavier = more)
        public float mooringSway = 5f;             // degrees it swings round its line
        public float surge = 0.3f;                 // metres it drifts fore and aft
        public float seed;

        // swell components: amplitude (m), wavelength (m), turn from the main direction (deg)
        static readonly Vector3[] Waves = { new Vector3(0.10f, 22f, 0f), new Vector3(0.045f, 9f, 35f), new Vector3(0.02f, 3.5f, -60f) };
        static readonly Vector2 SwellTo = new Vector2(1f, 0.25f).normalized;   // from the open sea (world -X) toward the shore

        Vector3 basePos; Quaternion baseRot; bool started;
        float heave, heaveV, pitch, pitchV, roll, rollV;

        public static float Sea(Vector2 p, float t)
        {
            float h = 0f;
            for (int i = 0; i < Waves.Length; i++)
            {
                var w = Waves[i];
                Vector2 d = Quaternion.Euler(0f, 0f, w.z) * SwellTo;
                float k = 2f * Mathf.PI / w.y, omega = Mathf.Sqrt(9.81f * k);
                h += w.x * Mathf.Sin(Vector2.Dot(d, p) * k - omega * t + i * 1.7f);
            }
            return h;
        }

        void Start() { basePos = transform.localPosition; baseRot = transform.localRotation; started = true; }

        void Update()
        {
            if (!started) return;
            float t = Time.time;
            var parent = transform.parent;
            System.Func<Vector3, float> At = local =>
            {
                var w = basePos + baseRot * local;
                if (parent) w = parent.TransformPoint(w);
                return Sea(new Vector2(w.x, w.z), t);
            };
            float bow = At(new Vector3(-length / 2f, 0f, 0f)), stern = At(new Vector3(length / 2f, 0f, 0f));
            float pz = At(new Vector3(0f, 0f, beam / 2f)), mz = At(new Vector3(0f, 0f, -beam / 2f));

            heave = Mathf.SmoothDamp(heave, (bow + stern + pz + mz) * 0.25f, ref heaveV, lag);
            pitch = Mathf.SmoothDamp(pitch, -Mathf.Atan2(bow - stern, length) * Mathf.Rad2Deg, ref pitchV, lag);
            roll = Mathf.SmoothDamp(roll, -Mathf.Atan2(pz - mz, beam) * Mathf.Rad2Deg * 1.6f, ref rollV, lag * 1.3f);   // rolls more than it pitches

            float yaw = (Mathf.PerlinNoise(t * 0.04f, seed) - 0.5f) * 2f * mooringSway;
            float drift = (Mathf.PerlinNoise(seed, t * 0.06f) - 0.5f) * 2f * surge;
            transform.localPosition = basePos + Vector3.up * heave + baseRot * new Vector3(drift, 0f, 0f);
            transform.localRotation = baseRot * Quaternion.Euler(0f, yaw, 0f) * Quaternion.Euler(roll, 0f, pitch);
        }
    }
}
