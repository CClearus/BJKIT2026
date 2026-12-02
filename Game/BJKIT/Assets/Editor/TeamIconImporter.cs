#if UNITY_EDITOR
using UnityEditor;
using UnityEngine;

namespace BJKIT.BoardGame
{
    /// Pictures in Resources/TeamIcons (made by tools/make-team-icons.py) are imported as sprites standing on their
    /// bottom centre (the foot of the stick), sharp and not rescaled to a power of two.
    public class TeamIconImporter : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if (!assetPath.Contains("/Resources/TeamIcons/")) return;   // Unity asset paths always use /
            var ti = (TextureImporter)assetImporter;
            ti.textureType = TextureImporterType.Sprite;
            ti.spriteImportMode = SpriteImportMode.Single;
            ti.mipmapEnabled = false;
            ti.alphaIsTransparency = true;
            ti.npotScale = TextureImporterNPOTScale.None;
            ti.filterMode = FilterMode.Bilinear;
            ti.textureCompression = TextureImporterCompression.Uncompressed;
            var s = new TextureImporterSettings();
            ti.ReadTextureSettings(s);
            s.spriteAlignment = (int)SpriteAlignment.BottomCenter;
            s.spritePixelsPerUnit = 100f;
            ti.SetTextureSettings(s);
        }
    }
}
#endif
