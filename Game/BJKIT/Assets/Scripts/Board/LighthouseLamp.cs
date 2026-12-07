using UnityEngine;

namespace BJKIT.BoardGame
{
    /// The lighthouse lamp: the lens and its two beams turn round the tower, the lamp glows brighter each time a beam
    /// sweeps past the board camera. Play mode and the web build only (the scene is not changed while editing).
    public class LighthouseLamp : MonoBehaviour
    {
        public Transform turner;          // lens + beams
        public Renderer core;             // the bright bulb
        public float degreesPerSecond = 45f;
        public Color glow = new Color(1f, 0.88f, 0.55f);
        public float glowLow = 3f, glowHigh = 9f;
        MaterialPropertyBlock block;
        static readonly int Emission = Shader.PropertyToID("_EmissionColor");

        void Update()
        {
            if (turner) turner.localRotation = Quaternion.Euler(0f, Time.time * degreesPerSecond, 0f);
            if (!core) return;
            if (block == null) block = new MaterialPropertyBlock();
            // flash when a beam points toward the camera (two beams: twice a turn)
            var cam = Camera.main;
            float k = 0f;
            if (cam && turner)
            {
                var toCam = cam.transform.position - turner.position; toCam.y = 0f;
                var beam = turner.right; beam.y = 0f;
                k = Mathf.Pow(Mathf.Abs(Vector3.Dot(beam.normalized, toCam.normalized)), 8f);
            }
            core.GetPropertyBlock(block);
            block.SetColor(Emission, glow * Mathf.Lerp(glowLow, glowHigh, k));
            core.SetPropertyBlock(block);
        }
    }
}
