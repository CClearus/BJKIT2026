// Tools → Board → Apply Sand Ground
// The terrain had no terrain layer: the editor then draws a checker placeholder, but a player build
// (the website) draws plain white ground, which washes the whole board out under the desert sun.
// This makes a tileable sand texture + normal map, a TerrainLayer, and paints the whole terrain with it.
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class SandGround
{
    const string Folder = "Assets/Board/Ground";
    const string AlbedoPath = Folder + "/Sand_Albedo.png";
    const string NormalPath = Folder + "/Sand_Normal.png";
    public const string LayerPath = Folder + "/Sand.terrainlayer";
    const string PlaneMatPath = Folder + "/Sand_Plane.mat";
    const int Size = 512;          // texture pixels (tileable)
    const float TileMeters = 12f;  // one texture tile on the ground

    // Sand colour (sRGB), light and shadowed grains.
    static readonly Color SandLight = new Color(0.82f, 0.76f, 0.69f);
    static readonly Color SandDark = new Color(0.73f, 0.66f, 0.58f);

    [MenuItem("Tools/Board/Apply Sand Ground")]
    public static void Apply()
    {
        var terrain = Terrain.activeTerrain;
        if (!terrain) { Debug.LogError("[Sand] No terrain in the scene."); return; }
        if (!AssetDatabase.IsValidFolder("Assets/Board")) AssetDatabase.CreateFolder("Assets", "Board");
        if (!AssetDatabase.IsValidFolder(Folder)) AssetDatabase.CreateFolder("Assets/Board", "Ground");

        MakeTextures();
        var albedo = AssetDatabase.LoadAssetAtPath<Texture2D>(AlbedoPath);
        var normal = AssetDatabase.LoadAssetAtPath<Texture2D>(NormalPath);

        var layer = AssetDatabase.LoadAssetAtPath<TerrainLayer>(LayerPath);
        if (!layer) { layer = new TerrainLayer(); AssetDatabase.CreateAsset(layer, LayerPath); }
        layer.diffuseTexture = albedo;
        layer.normalMapTexture = normal;
        layer.normalScale = 0.6f;
        layer.tileSize = new Vector2(TileMeters, TileMeters);
        layer.smoothness = 0.05f;
        layer.metallic = 0f;
        EditorUtility.SetDirty(layer);

        var data = terrain.terrainData;
        Undo.RecordObject(data, "Apply Sand Ground");
        data.terrainLayers = new[] { layer };
        var a = new float[data.alphamapHeight, data.alphamapWidth, 1];
        for (int y = 0; y < data.alphamapHeight; y++)
            for (int x = 0; x < data.alphamapWidth; x++) a[y, x, 0] = 1f;
        data.SetAlphamaps(0, 0, a);
        EditorUtility.SetDirty(data);

        // The flat sand plane under the terrain used the package's grey Lit material: give it the sand too.
        var plane = terrain.transform.Find("Plane");
        if (plane)
        {
            var m = AssetDatabase.LoadAssetAtPath<Material>(PlaneMatPath);
            if (!m) { m = new Material(Shader.Find("Universal Render Pipeline/Lit")); AssetDatabase.CreateAsset(m, PlaneMatPath); }
            m.SetTexture("_BaseMap", albedo);
            m.SetColor("_BaseColor", Color.white);
            var r = plane.GetComponent<Renderer>();
            var ps = plane.lossyScale;   // Unity plane = 10 m: tile like the terrain
            m.SetTextureScale("_BaseMap", new Vector2(ps.x * 10f / TileMeters, ps.z * 10f / TileMeters));
            m.SetFloat("_Smoothness", 0.05f);
            EditorUtility.SetDirty(m);
            Undo.RecordObject(r, "Apply Sand Ground");
            r.sharedMaterial = m;
        }

        AssetDatabase.SaveAssets();
        EditorSceneManager.MarkSceneDirty(terrain.gameObject.scene);
        Debug.Log("[Sand] Terrain painted with " + LayerPath);

        // The ocean paints wet and beach sand along its coast as extra layers: put them back.
        OceanBuilder.PaintShore();
        TrailPainter.Paint();
    }

    // ------------------------------------------------------------------ textures

    static void MakeTextures()
    {
        WriteAlbedo(AlbedoPath, SandLight, SandDark, 0);

        var h = new float[Size, Size];
        for (int y = 0; y < Size; y++)
            for (int x = 0; x < Size; x++)
            {
                float u = x / (float)Size, v = y / (float)Size;
                float grain = Noise(u, v, 128, 7) * 0.6f + Noise(u, v, 256, 9) * 0.4f;
                // wind ripples (wavy lines) for the normal map
                float warp = (Fbm(u, v, 3, 3, 5) - 0.5f) * 0.25f;
                float ripple = Mathf.Sin((v + warp + u * 0.15f) * Mathf.PI * 2f * 14f);
                h[x, y] = ripple * 0.5f + (grain - 0.5f) * 0.6f;
            }

        var nrm = new Texture2D(Size, Size, TextureFormat.RGB24, false);
        const float strength = 2.2f;
        for (int y = 0; y < Size; y++)
            for (int x = 0; x < Size; x++)
            {
                float dx = h[(x + 1) % Size, y] - h[(x + Size - 1) % Size, y];
                float dy = h[x, (y + 1) % Size] - h[x, (y + Size - 1) % Size];
                var n = new Vector3(-dx * strength, -dy * strength, 1f).normalized;
                nrm.SetPixel(x, y, new Color(n.x * 0.5f + 0.5f, n.y * 0.5f + 0.5f, n.z * 0.5f + 0.5f));
            }
        nrm.Apply();
        Write(nrm, NormalPath);

        Import(AlbedoPath, false);
        Import(NormalPath, true);
    }

    // Tileable sand colour texture (soft patches + fine grain + a few dark specks). Also used by the
    // ocean tool for the wet and beach sand on its coast (same pattern, other colours, other seed).
    public static void WriteAlbedo(string assetPath, Color light, Color dark, int seed)
    {
        var albedo = new Texture2D(Size, Size, TextureFormat.RGB24, false);
        for (int y = 0; y < Size; y++)
            for (int x = 0; x < Size; x++)
            {
                float u = x / (float)Size, v = y / (float)Size;
                float patch = Fbm(u, v, 4, 3, 1 + seed);
                float grain = Noise(u, v, 128, 7 + seed) * 0.6f + Noise(u, v, 256, 9 + seed) * 0.4f;
                float speck = Noise(u, v, 200, 11 + seed) > 0.86f ? 1f : 0f;
                float t = Mathf.Clamp01(0.5f + (patch - 0.5f) * 1.3f + (grain - 0.5f) * 0.35f - speck * 0.25f);
                albedo.SetPixel(x, y, Color.Lerp(dark, light, t));
            }
        albedo.Apply();
        Write(albedo, assetPath);
        Import(assetPath, false);
    }

    static void Write(Texture2D t, string assetPath)
    {
        File.WriteAllBytes(Path.Combine(Path.GetDirectoryName(Application.dataPath), assetPath), t.EncodeToPNG());
        Object.DestroyImmediate(t);
    }

    public static void Import(string path, bool normalMap)
    {
        AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
        var ti = (TextureImporter)AssetImporter.GetAtPath(path);
        ti.textureType = normalMap ? TextureImporterType.NormalMap : TextureImporterType.Default;
        ti.sRGBTexture = !normalMap;
        ti.wrapMode = TextureWrapMode.Repeat;
        ti.mipmapEnabled = true;
        ti.anisoLevel = 4;   // the board is seen at 45°
        ti.SaveAndReimport();
    }

    // Tileable value noise: `period` cells across the tile.
    public static float Noise(float u, float v, int period, int seed)
    {
        float x = u * period, y = v * period;
        int x0 = Mathf.FloorToInt(x), y0 = Mathf.FloorToInt(y);
        float fx = x - x0, fy = y - y0;
        fx = fx * fx * (3f - 2f * fx); fy = fy * fy * (3f - 2f * fy);
        float a = Hash(x0, y0, period, seed), b = Hash(x0 + 1, y0, period, seed);
        float c = Hash(x0, y0 + 1, period, seed), d = Hash(x0 + 1, y0 + 1, period, seed);
        return Mathf.Lerp(Mathf.Lerp(a, b, fx), Mathf.Lerp(c, d, fx), fy);
    }

    public static float Fbm(float u, float v, int basePeriod, int octaves, int seed)
    {
        float sum = 0f, amp = 0.5f, norm = 0f;
        int p = basePeriod;
        for (int o = 0; o < octaves; o++) { sum += Noise(u, v, p, seed + o * 13) * amp; norm += amp; amp *= 0.5f; p *= 2; }
        return sum / norm;
    }

    static float Hash(int x, int y, int period, int seed)
    {
        x = ((x % period) + period) % period; y = ((y % period) + period) % period;
        float s = Mathf.Sin(x * 127.1f + y * 311.7f + seed * 74.7f) * 43758.5453f;
        return s - Mathf.Floor(s);
    }
}
