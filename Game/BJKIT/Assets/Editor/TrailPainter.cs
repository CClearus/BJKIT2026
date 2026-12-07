using BJKIT.BoardGame;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

// Tools -> Board -> Paint Trails
// Paints a worn packed-dirt trail into the terrain under every board link (and a wider patch under each node),
// as the LAST terrain layer. Only desert sand is covered (never the beach or the sea bed). Safe to run again:
// the trail channel is cleared first. Other tools (Apply Sand Ground, Build Ocean) call Paint() at the end,
// because they rewrite the layers.
public static class TrailPainter
{
    const string Folder = "Assets/Board/Ground";
    const string AlbedoPath = Folder + "/Trail_Albedo.png";
    const string LayerPath = Folder + "/Trail.terrainlayer";

    static readonly Color Light = new Color(0.62f, 0.47f, 0.34f);
    static readonly Color Dark = new Color(0.48f, 0.35f, 0.25f);

    const float CoreHalf = 1.2f;     // fully dirt within this distance of the link line (ribbon half width is 1.1)
    const float FadeTo = 2.3f;       // soft, ragged edge out to here
    const float NodeCore = 2.8f;     // patch under a node
    const float NodeFade = 3.9f;
    const float Strength = 0.85f;

    [MenuItem("Tools/Board/Paint Trails")]
    public static void Paint()
    {
        var terrain = Terrain.activeTerrain;
        if (!terrain) return;
        var nodes = Object.FindObjectsByType<BoardNode>(FindObjectsSortMode.None);
        if (nodes.Length == 0) return;
        var data = terrain.terrainData;

        var layer = EnsureLayer();
        var layers = new System.Collections.Generic.List<TerrainLayer>(data.terrainLayers);
        int trailIdx = layers.IndexOf(layer);
        if (trailIdx < 0) { layers.Add(layer); trailIdx = layers.Count - 1; data.terrainLayers = layers.ToArray(); }
        int n = layers.Count;

        int res = data.alphamapResolution;
        var a = data.GetAlphamaps(0, 0, res, res);
        Vector3 tp = terrain.transform.position, size = data.size;
        float cell = size.x / res;

        // clear the trail channel, give its weight back to sand (layer 0)
        for (int y = 0; y < res; y++) for (int x = 0; x < res; x++) { a[y, x, 0] += a[y, x, trailIdx]; a[y, x, trailIdx] = 0f; }

        var w = new float[res, res];
        System.Action<Vector2, Vector2> seg = (p0, p1) =>
        {
            float pad = FadeTo + 1f;
            int x0 = Mathf.Max(0, Mathf.FloorToInt((Mathf.Min(p0.x, p1.x) - pad - tp.x) / size.x * res));
            int x1 = Mathf.Min(res - 1, Mathf.CeilToInt((Mathf.Max(p0.x, p1.x) + pad - tp.x) / size.x * res));
            int y0 = Mathf.Max(0, Mathf.FloorToInt((Mathf.Min(p0.y, p1.y) - pad - tp.z) / size.z * res));
            int y1 = Mathf.Min(res - 1, Mathf.CeilToInt((Mathf.Max(p0.y, p1.y) + pad - tp.z) / size.z * res));
            var d = p1 - p0; float len2 = Mathf.Max(d.sqrMagnitude, 1e-4f);
            for (int y = y0; y <= y1; y++)
                for (int x = x0; x <= x1; x++)
                {
                    var p = new Vector2(tp.x + (x + 0.5f) / res * size.x, tp.z + (y + 0.5f) / res * size.z);
                    float t = Mathf.Clamp01(Vector2.Dot(p - p0, d) / len2);
                    float dist = Vector2.Distance(p, p0 + d * t);
                    float rag = (Mathf.PerlinNoise(p.x * 0.45f, p.y * 0.45f) - 0.5f) * 1.1f;
                    float v = 1f - Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(CoreHalf, FadeTo, dist + rag));
                    if (v > w[y, x]) w[y, x] = v;
                }
        };
        foreach (var node in nodes)
        {
            var c = new Vector2(node.transform.position.x, node.transform.position.z);
            seg(c, c); // a disc: handled by the node radii below
            foreach (var l in node.links)
                if (l && string.CompareOrdinal(node.id, l.id) < 0)
                    seg(c, new Vector2(l.transform.position.x, l.transform.position.z));
        }
        // extra trails to decorations: children named "Trail point 0..n" of one parent (e.g. the cave by CaveBuilder)
        var extra = new System.Collections.Generic.Dictionary<Transform, System.Collections.Generic.SortedDictionary<int, Vector2>>();
        foreach (var tr in Object.FindObjectsByType<Transform>(FindObjectsSortMode.None))
        {
            int k;
            if (!tr.parent || !tr.name.StartsWith("Trail point ") || !int.TryParse(tr.name.Substring(12), out k)) continue;
            if (!extra.ContainsKey(tr.parent)) extra[tr.parent] = new System.Collections.Generic.SortedDictionary<int, Vector2>();
            extra[tr.parent][k] = new Vector2(tr.position.x, tr.position.z);
        }
        foreach (var pts in extra.Values)
        {
            var list = new System.Collections.Generic.List<Vector2>(pts.Values);
            for (int i = 1; i < list.Count; i++) seg(list[i - 1], list[i]);
        }
        // node patches (wider than the trail)
        foreach (var node in nodes)
        {
            var c = new Vector2(node.transform.position.x, node.transform.position.z);
            int x0 = Mathf.Max(0, Mathf.FloorToInt((c.x - NodeFade - tp.x) / size.x * res)), x1 = Mathf.Min(res - 1, Mathf.CeilToInt((c.x + NodeFade - tp.x) / size.x * res));
            int y0 = Mathf.Max(0, Mathf.FloorToInt((c.y - NodeFade - tp.z) / size.z * res)), y1 = Mathf.Min(res - 1, Mathf.CeilToInt((c.y + NodeFade - tp.z) / size.z * res));
            for (int y = y0; y <= y1; y++)
                for (int x = x0; x <= x1; x++)
                {
                    var p = new Vector2(tp.x + (x + 0.5f) / res * size.x, tp.z + (y + 0.5f) / res * size.z);
                    float rag = (Mathf.PerlinNoise(p.x * 0.4f + 9f, p.y * 0.4f) - 0.5f) * 1.4f;
                    float v = 1f - Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(NodeCore, NodeFade, Vector2.Distance(p, c) + rag));
                    if (v > w[y, x]) w[y, x] = v;
                }
        }

        // apply: only over desert sand (layer 0), so the beach / sea bed stay as they are
        for (int y = 0; y < res; y++)
            for (int x = 0; x < res; x++)
            {
                float v = w[y, x] * Strength * a[y, x, 0];
                if (v <= 0f) continue;
                a[y, x, 0] -= v; a[y, x, trailIdx] = v;
            }
        data.SetAlphamaps(0, 0, a);
        EditorUtility.SetDirty(data);
        EditorSceneManager.MarkSceneDirty(terrain.gameObject.scene);
        Debug.Log("[Trail] Painted trails under " + nodes.Length + " nodes (layer " + trailIdx + " of " + n + ").");
    }

    [MenuItem("Tools/Board/Remove Trails")]
    public static void Remove()
    {
        var terrain = Terrain.activeTerrain; if (!terrain) return;
        var data = terrain.terrainData;
        var layer = AssetDatabase.LoadAssetAtPath<TerrainLayer>(LayerPath);
        var layers = new System.Collections.Generic.List<TerrainLayer>(data.terrainLayers);
        int i = layer ? layers.IndexOf(layer) : -1;
        if (i < 0) return;
        int res = data.alphamapResolution;
        var a = data.GetAlphamaps(0, 0, res, res);
        for (int y = 0; y < res; y++) for (int x = 0; x < res; x++) { a[y, x, 0] += a[y, x, i]; a[y, x, i] = 0f; }
        // keep the channel (cheap) but unused; drop the layer only when it is the last one
        if (i == layers.Count - 1)
        {
            var b = new float[res, res, layers.Count - 1];
            for (int y = 0; y < res; y++) for (int x = 0; x < res; x++) for (int k = 0; k < layers.Count - 1; k++) b[y, x, k] = a[y, x, k];
            layers.RemoveAt(i); data.terrainLayers = layers.ToArray(); a = b;
        }
        data.SetAlphamaps(0, 0, a);
        EditorUtility.SetDirty(data);
    }

    static TerrainLayer EnsureLayer()
    {
        var sand = AssetDatabase.LoadAssetAtPath<TerrainLayer>(SandGround.LayerPath);
        if (!System.IO.File.Exists(System.IO.Path.Combine(System.IO.Path.GetDirectoryName(Application.dataPath), AlbedoPath)))
            SandGround.WriteAlbedo(AlbedoPath, Light, Dark, 120);
        var l = AssetDatabase.LoadAssetAtPath<TerrainLayer>(LayerPath);
        if (!l) { l = new TerrainLayer(); AssetDatabase.CreateAsset(l, LayerPath); }
        l.diffuseTexture = AssetDatabase.LoadAssetAtPath<Texture2D>(AlbedoPath);
        if (sand) { l.normalMapTexture = sand.normalMapTexture; l.tileSize = new Vector2(6f, 6f); }
        l.normalScale = 0.9f; l.smoothness = 0.04f; l.metallic = 0f;
        EditorUtility.SetDirty(l);
        return l;
    }
}
