// Tools → Board → Build Ocean / Remove Ocean
// The sea on the right-hand side of the board. Its coast is the line the user drew on the board camera, from
// the back cliff past the gold-panning dead end and River Station down past the bottom edge of the map; from
// there the water runs out to the cliffs on the right and behind the camera, so it never closes into a lake.
//
// Water = our own shader (Assets/Shaders/OceanWater.shader) on a mesh whose edge is the coastline (smooth;
// the terrain grid crossing the water made a jagged edge). uv0.x = distance to the coast for colour and surf.
// Land: a gentle beach slope into the water, dark wet sand at the waterline, a strip of pale beach sand that
// blends into the desert, and rocks along the coast (copies of the fbx's desert rocks).
//
// The sand there was at the terrain's lowest height, so there was no room to dig: the tool lowers the Terrain
// object by `Shift` and raises every height by the same amount (same world shape), then digs the sea bed.
// Heights before the sea are kept in `Snapshot` (gzip) and put back on a rebuild or by Remove Ocean.
// The flat sand "Plane" under the terrain (child of the Terrain, y 3.99) would cover the bed, so it is lowered
// below it (it only shows past the terrain edges, never on camera); the fbx's own buried ground plane (yellow,
// y 3.8) is hidden for the same reason.
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using BJKIT.BoardGame;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

public static class OceanBuilder
{
    public const string RootName = "Ocean";
    const string Folder = "Assets/Board/Ocean";
    const string MeshPath = Folder + "/OceanWater.asset";
    const string MatPath = Folder + "/Ocean_Water.mat";
    const string NormalPath = Folder + "/Ocean_Ripples.png";
    const string Snapshot = Folder + "/TerrainBeforeOcean.bytes";
    const string GroundFolder = "Assets/Board/Ground";
    const string WetAlbedoPath = GroundFolder + "/SandWet_Albedo.png";
    const string WetLayerPath = GroundFolder + "/SandWet.terrainlayer";
    const string BeachAlbedoPath = GroundFolder + "/Beach_Albedo.png";
    const string BeachLayerPath = GroundFolder + "/Beach.terrainlayer";

    // Coast (world x, z), back → front. The middle 10 points are the user's line; the first two run it on into
    // the back cliff, the last three out past the bottom edge (behind the camera).
    static readonly Vector2[] Coast = {
        new Vector2(-170f, -58f), new Vector2(-152f, -40f),
        new Vector2(-136.5f, -26.5f), new Vector2(-109.4f, -8.6f), new Vector2(-85.1f, 18.0f), new Vector2(-71.1f, 35.2f),
        new Vector2(-61.2f, 45.1f), new Vector2(-46.3f, 57.9f), new Vector2(-36.2f, 67.6f), new Vector2(-26.4f, 80.0f),
        new Vector2(-17.7f, 91.9f), new Vector2(-11.5f, 103f),
        new Vector2(-7f, 116f), new Vector2(-2f, 140f), new Vector2(4f, 175f) };
    // The open sea: under the cliffs on the right and behind the camera (never seen).
    static readonly Vector2[] Open = { new Vector2(-40f, 260f), new Vector2(-480f, 260f), new Vector2(-480f, -240f), new Vector2(-200f, -240f) };
    static readonly Vector2 Centre = new Vector2(-170f, 60f);   // every point of the outline must be seen from here

    const float WaterY = 3.75f;       // sea level (the flat sand is at 4.0)
    const float Shift = 3f;           // terrain lowered / heights raised by this: room to dig
    const float ShoreDrop = 0.2f;     // bed right at the waterline sits this far under the water
    const float BeachSlope = 0.1f;    // rise per metre up the beach
    const float NodeClear = 6.5f, PathClear = 4f, PropClear = 1.5f;   // coast keeps this far away
    const float WetBand = 2.8f, BeachBand = 15f;
    const int Segments = 720;
    static readonly float[] Rings = { 0.25f, 0.45f, 0.6f, 0.72f, 0.81f, 0.87f, 0.915f, 0.95f, 0.975f, 0.99f, 1f };
    const int RockClusters = 7;   // clumps of 1-4 rocks along the visible coast

    static readonly string[] Buried = { "ICTP camp game map assests/Plane" };
    static readonly string[] RockModels = { "Rock1", "Rock2", "Rock3" };   // children of the fbx

    // Depth of the sea bed below sea level, `d` metres out from the waterline.
    static float Depth(float d)
    {
        return ShoreDrop + 0.45f * S01(d / 4f) + 2.0f * S01((d - 3f) / 40f);
    }
    static float MaxDepth { get { return ShoreDrop + 0.45f + 2.0f; } }
    static float S01(float x) { x = Mathf.Clamp01(x); return x * x * (3f - 2f * x); }

    // ------------------------------------------------------------------ menu

    [MenuItem("Tools/Board/Build Ocean")]
    public static void BuildMenu() { Build(false); }

    [MenuItem("Tools/Board/Remove Ocean")]
    public static void Remove()
    {
        var terrain = Terrain.activeTerrain;
        if (terrain && RestoreTerrain(terrain)) AssetDatabase.DeleteAsset(Snapshot);
        var root = GameObject.Find(RootName);
        if (root) Undo.DestroyObjectImmediate(root);
        SetBuried(true);
        if (terrain) SandOnly(terrain.terrainData);
        AssetDatabase.SaveAssets();
        if (terrain) EditorSceneManager.MarkSceneDirty(terrain.gameObject.scene);
        Debug.Log("[Ocean] Removed, terrain heights restored.");
    }

    public static void Build(bool resetMaterial)
    {
        var terrain = Terrain.activeTerrain;
        if (!terrain) { Debug.LogError("[Ocean] No terrain in the scene."); return; }
        if (!AssetDatabase.IsValidFolder("Assets/Board")) AssetDatabase.CreateFolder("Assets", "Board");
        if (!AssetDatabase.IsValidFolder(Folder)) AssetDatabase.CreateFolder("Assets/Board", "Ocean");

        var old = GameObject.Find(RootName);
        if (old) Undo.DestroyObjectImmediate(old);   // so its rocks are not taken for props

        // 1. coastline
        var guard = Obstacles();
        var outline = Outline(guard);
        if (outline == null) return;
        var all = new SegHash(); var coast = new SegHash();
        var field = new DistField(outline, new Rect(-205f, -136f, 270f, 260f));
        var rawCoast = new SegHash();
        var smoothCoast = Smooth(Coast, false);
        for (int i = 0; i < smoothCoast.Count - 1; i++) rawCoast.Add(smoothCoast[i], smoothCoast[i + 1]);
        for (int i = 0; i < outline.Count; i++)
        {
            Vector2 a = outline[i], b = outline[(i + 1) % outline.Count];
            all.Add(a, b);
            if (rawCoast.Dist(a, 20f) < 15f && rawCoast.Dist(b, 20f) < 15f) coast.Add(a, b);
        }

        // 2. heights back to before the sea (or remember them), make room to dig, then dig
        if (!RestoreTerrain(terrain)) SaveSnapshot(terrain);
        var data = terrain.terrainData;
        MoveTerrainKeepChildren(terrain, -Shift);
        var plane = terrain.transform.Find("Plane");
        float floor = WaterY - MaxDepth - 0.3f;
        if (plane && plane.position.y > floor)
        {
            Undo.RecordObject(plane, "Build Ocean");
            plane.position = new Vector3(plane.position.x, floor, plane.position.z);
        }
        SetBuried(false);

        int res = data.heightmapResolution;
        var h = data.GetHeights(0, 0, res, res);
        float add = Shift / data.size.y;
        for (int y = 0; y < res; y++) for (int x = 0; x < res; x++) h[y, x] += add;
        Vector3 tp = terrain.transform.position, size = data.size;
        for (int y = 0; y < res; y++)
        {
            float z = tp.z + y / (float)(res - 1) * size.z;
            var cross = Crossings(outline, z);
            int ci = 0; bool inside = false;
            for (int x = 0; x < res; x++)
            {
                var p = new Vector2(tp.x + x / (float)(res - 1) * size.x, z);
                while (ci < cross.Count && cross[ci] < p.x) { inside = !inside; ci++; }
                float d = field.Sample(p);
                if (d < 8f) d = all.Dist(p, 8.5f);
                if (!inside && d >= 50f) continue;
                float ground = tp.y + h[y, x] * size.y;
                float target = inside ? WaterY - Depth(d) : WaterY - ShoreDrop + d * BeachSlope;
                if (target >= ground) continue;
                if (!inside || d < 10f)
                {
                    float drop = Mathf.Max(0f, guard.AllowedDrop(p));
                    target = Mathf.Max(target, ground - drop);
                }
                h[y, x] = (target - tp.y) / size.y;
            }
        }
        data.SetHeights(0, 0, h);

        // 3. water mesh + material
        var mesh = AssetDatabase.LoadAssetAtPath<Mesh>(MeshPath);
        bool isNew = !mesh;
        if (isNew) mesh = new Mesh { name = "OceanWater", indexFormat = IndexFormat.UInt32 };
        WaterMesh(outline, coast, mesh);   // written into the saved mesh (replacing the asset left the old mesh on the GPU)
        if (isNew) AssetDatabase.CreateAsset(mesh, MeshPath); else EditorUtility.SetDirty(mesh);
        var mat = WaterMaterial(resetMaterial);

        var root = new GameObject(RootName);
        Undo.RegisterCreatedObjectUndo(root, "Build Ocean");
        var water = new GameObject("Ocean Water");
        water.transform.SetParent(root.transform, false);
        water.AddComponent<MeshFilter>().sharedMesh = mesh;
        var mr = water.AddComponent<MeshRenderer>();
        mr.sharedMaterial = mat;
        mr.shadowCastingMode = ShadowCastingMode.Off;
        mr.receiveShadows = true;
        mr.lightProbeUsage = LightProbeUsage.Off;
        mr.reflectionProbeUsage = ReflectionProbeUsage.Off;

        // 4. beach colours, rocks
        Paint(outline, all, field);
        Rocks(root.transform, terrain, coast, outline, guard);

        AssetDatabase.SaveAssets();
        EditorSceneManager.MarkSceneDirty(terrain.gameObject.scene);
        Debug.Log("[Ocean] Built, terrain shifted " + Shift + " m to dig the sea bed.");
    }

    // ------------------------------------------------------------------ outline

    // Closed outline (world x, z), or null if the centre is blocked.
    static List<Vector2> Outline(Guard guard)
    {
        if (guard.Clearance(Centre) < 0f) { Debug.LogError("[Ocean] The centre is too close to a node, path or prop."); return null; }
        var shape = new List<Vector2>(Coast); shape.AddRange(Open);
        var curve = Smooth(shape.ToArray(), true);
        var dirs = new Vector2[Segments];
        var limit = new float[Segments];
        var r = new float[Segments];
        for (int i = 0; i < Segments; i++)
        {
            float a = i / (float)Segments * Mathf.PI * 2f;
            dirs[i] = new Vector2(Mathf.Cos(a), Mathf.Sin(a));
            float len = RayHit(curve, Centre, dirs[i]) + (Mathf.PerlinNoise(a * 6f, 5.3f) - 0.5f) * 2f;
            // walk out until something is too close (sphere tracing: clearance is a distance)
            float s = 0f;
            while (s < len)
            {
                float c = guard.Clearance(Centre + dirs[i] * s);
                if (c < 0f) { s = Mathf.Max(0f, s - 0.3f); break; }
                s += Mathf.Max(0.2f, c * 0.9f);
            }
            limit[i] = Mathf.Min(s, len);
            r[i] = limit[i];
        }
        // smooth the dents made by nodes/paths/props, never growing past where it was stopped
        var tmp = new float[Segments];
        for (int pass = 0; pass < 12; pass++)
        {
            for (int i = 0; i < Segments; i++)
            {
                float sum = 0f, wsum = 0f;
                for (int k = -8; k <= 8; k++) { float w = Mathf.Exp(-k * k / 20f); sum += r[(i + k + Segments) % Segments] * w; wsum += w; }
                tmp[i] = Mathf.Min(sum / wsum, limit[i]);
            }
            System.Array.Copy(tmp, r, Segments);
        }
        var pts = new List<Vector2>(Segments);
        for (int i = 0; i < Segments; i++) pts.Add(Centre + dirs[i] * r[i]);
        return pts;
    }

    // Catmull-Rom through the points, every ~0.5 m.
    static List<Vector2> Smooth(Vector2[] pts, bool closed)
    {
        var o = new List<Vector2>(); int n = pts.Length, last = closed ? n : n - 1;
        for (int i = 0; i < last; i++)
        {
            Vector2 a = pts[closed ? (i - 1 + n) % n : Mathf.Max(0, i - 1)], b = pts[i];
            Vector2 c = pts[(i + 1) % n], d = pts[closed ? (i + 2) % n : Mathf.Min(n - 1, i + 2)];
            int k = Mathf.Max(1, Mathf.CeilToInt((c - b).magnitude / 0.5f));
            for (int j = 0; j < k; j++)
            {
                float t = j / (float)k, t2 = t * t, t3 = t2 * t;
                o.Add(0.5f * (2f * b + (c - a) * t + (2f * a - 5f * b + 4f * c - d) * t2 + (3f * b - a - 3f * c + d) * t3));
            }
        }
        if (!closed) o.Add(pts[n - 1]);
        return o;
    }

    // Distance from o along dir to the first crossing of the closed curve.
    static float RayHit(List<Vector2> poly, Vector2 o, Vector2 dir)
    {
        float best = float.MaxValue;
        for (int i = 0; i < poly.Count; i++)
        {
            Vector2 a = poly[i], e = poly[(i + 1) % poly.Count] - a;
            float den = dir.x * e.y - dir.y * e.x;
            if (Mathf.Abs(den) < 1e-6f) continue;
            Vector2 w = a - o;
            float t = (w.x * e.y - w.y * e.x) / den, u = (w.x * dir.y - w.y * dir.x) / den;
            if (t > 0f && u >= 0f && u <= 1f) best = Mathf.Min(best, t);
        }
        return best == float.MaxValue ? 0f : best;
    }

    // Sorted x where the closed polygon crosses the line z (for inside tests along a row).
    static List<float> Crossings(List<Vector2> poly, float z)
    {
        var xs = new List<float>();
        for (int i = 0, j = poly.Count - 1; i < poly.Count; j = i++)
        {
            Vector2 a = poly[j], b = poly[i];
            if ((a.y > z) != (b.y > z)) xs.Add(a.x + (z - a.y) / (b.y - a.y) * (b.x - a.x));
        }
        xs.Sort();
        return xs;
    }

    // Segments in 6 m grid cells, for quick "distance to the nearest segment" queries.
    class SegHash
    {
        const float C = 6f;
        readonly List<Vector2> a = new List<Vector2>(), b = new List<Vector2>();
        readonly Dictionary<long, List<int>> cells = new Dictionary<long, List<int>>();
        static long Key(int x, int y) { return ((long)x << 32) ^ (uint)y; }

        public void Add(Vector2 p, Vector2 q)
        {
            int i = a.Count; a.Add(p); b.Add(q);
            int x0 = Mathf.FloorToInt(Mathf.Min(p.x, q.x) / C), x1 = Mathf.FloorToInt(Mathf.Max(p.x, q.x) / C);
            int y0 = Mathf.FloorToInt(Mathf.Min(p.y, q.y) / C), y1 = Mathf.FloorToInt(Mathf.Max(p.y, q.y) / C);
            for (int x = x0; x <= x1; x++)
                for (int y = y0; y <= y1; y++)
                {
                    List<int> l;
                    if (!cells.TryGetValue(Key(x, y), out l)) cells[Key(x, y)] = l = new List<int>();
                    l.Add(i);
                }
        }

        // Distance to the nearest segment, or maxR if none is that close.
        public float Dist(Vector2 p, float maxR)
        {
            float best = maxR * maxR;
            int rr = Mathf.CeilToInt(maxR / C), cx = Mathf.FloorToInt(p.x / C), cy = Mathf.FloorToInt(p.y / C);
            for (int x = cx - rr; x <= cx + rr; x++)
                for (int y = cy - rr; y <= cy + rr; y++)
                {
                    List<int> l;
                    if (!cells.TryGetValue(Key(x, y), out l)) continue;
                    foreach (int i in l)
                    {
                        Vector2 ab = b[i] - a[i];
                        float t = Mathf.Clamp01(Vector2.Dot(p - a[i], ab) / Mathf.Max(ab.sqrMagnitude, 1e-6f));
                        best = Mathf.Min(best, (a[i] + ab * t - p).sqrMagnitude);
                    }
                }
            return Mathf.Sqrt(best);
        }
    }

    // Distance to the outline on a 2 m grid (bilinear); 999 outside the area. Exact enough away from the shore.
    class DistField
    {
        const float Step = 2f;
        readonly Rect area; readonly int nx, nz; readonly float[] d;
        public DistField(List<Vector2> poly, Rect area)
        {
            this.area = area;
            nx = Mathf.CeilToInt(area.width / Step) + 1; nz = Mathf.CeilToInt(area.height / Step) + 1;
            d = new float[nx * nz];
            for (int z = 0; z < nz; z++)
                for (int x = 0; x < nx; x++)
                {
                    var p = new Vector2(area.xMin + x * Step, area.yMin + z * Step);
                    float best = float.MaxValue;
                    for (int i = 0, j = poly.Count - 1; i < poly.Count; j = i++)
                    {
                        Vector2 a = poly[j], ab = poly[i] - a;
                        float t = Mathf.Clamp01(Vector2.Dot(p - a, ab) / Mathf.Max(ab.sqrMagnitude, 1e-6f));
                        best = Mathf.Min(best, (a + ab * t - p).sqrMagnitude);
                    }
                    d[z * nx + x] = Mathf.Sqrt(best);
                }
        }
        public float Sample(Vector2 p)
        {
            float fx = (p.x - area.xMin) / Step, fz = (p.y - area.yMin) / Step;
            if (fx < 0f || fz < 0f || fx >= nx - 1 || fz >= nz - 1) return 999f;
            int x = (int)fx, z = (int)fz; fx -= x; fz -= z;
            float a = Mathf.Lerp(d[z * nx + x], d[z * nx + x + 1], fx), b = Mathf.Lerp(d[(z + 1) * nx + x], d[(z + 1) * nx + x + 1], fx);
            return Mathf.Lerp(a, b, fz);
        }
    }

    // ------------------------------------------------------------------ nodes, paths, props

    class Guard
    {
        public List<Vector2> nodes = new List<Vector2>();
        public List<Vector2> a = new List<Vector2>(), b = new List<Vector2>();
        public List<Vector3> props = new List<Vector3>();   // x, z, radius

        // How far p is from being too close to anything (negative = too close) for the coast.
        public float Clearance(Vector2 p)
        {
            float m = float.MaxValue;
            foreach (var n in nodes) m = Mathf.Min(m, (p - n).magnitude - NodeClear);
            for (int i = 0; i < a.Count; i++) m = Mathf.Min(m, SegDist(p, a[i], b[i]) - PathClear);
            foreach (var q in props) m = Mathf.Min(m, (p - new Vector2(q.x, q.y)).magnitude - q.z - PropClear);
            return m;
        }

        // How far below the sand the ground may be dug at p (0 right at a node or path).
        public float AllowedDrop(Vector2 p)
        {
            float m = float.MaxValue;
            foreach (var n in nodes) m = Mathf.Min(m, ((p - n).magnitude - 3.5f) * 0.8f);
            for (int i = 0; i < a.Count; i++) m = Mathf.Min(m, (SegDist(p, a[i], b[i]) - 2f) * 0.8f);
            return m;
        }

        static float SegDist(Vector2 p, Vector2 a, Vector2 b)
        {
            Vector2 ab = b - a;
            float t = Mathf.Clamp01(Vector2.Dot(p - a, ab) / Mathf.Max(ab.sqrMagnitude, 1e-6f));
            return (a + ab * t - p).magnitude;
        }
    }

    static Guard Obstacles()
    {
        var g = new Guard();
        foreach (var n in Object.FindObjectsByType<BoardNode>())
        {
            var p = new Vector2(n.transform.position.x, n.transform.position.z);
            g.nodes.Add(p);
            if (n.links == null) continue;
            foreach (var l in n.links)
            {
                if (!l || string.CompareOrdinal(n.id, l.id) > 0) continue;
                g.a.Add(p); g.b.Add(new Vector2(l.transform.position.x, l.transform.position.z));
            }
        }
        // props standing on the sand near the coast (cacti, rocks, trees …): the sea goes round them
        var near = new Rect(-200f, -60f, 220f, 190f);
        foreach (var r in Object.FindObjectsByType<Renderer>())
        {
            if (!r.enabled || !r.gameObject.activeInHierarchy || r is ParticleSystemRenderer) continue;
            if (r.GetComponentInParent<Board>() || r.GetComponentInParent<Terrain>()) continue;
            var b = r.bounds;
            if (b.size.x > 40f || b.size.z > 40f || b.min.y > 6f) continue;   // background, planes, things in the air
            var c = new Vector2(b.center.x, b.center.z);
            if (!near.Contains(c)) continue;
            g.props.Add(new Vector3(c.x, c.y, Mathf.Max(b.extents.x, b.extents.z)));
        }
        return g;
    }

    // ------------------------------------------------------------------ water mesh

    // Rings from the centre out to the outline. uv0.x = distance to the coast (m), for the shader.
    static void WaterMesh(List<Vector2> outline, SegHash coast, Mesh m)
    {
        var v = new List<Vector3>(); var uv = new List<Vector2>(); var nrm = new List<Vector3>(); var tri = new List<int>();
        int n = outline.Count;
        v.Add(new Vector3(Centre.x, WaterY, Centre.y));
        foreach (var f in Rings)
            for (int i = 0; i < n; i++)
            {
                var p = Vector2.Lerp(Centre, outline[i], f);
                v.Add(new Vector3(p.x, WaterY, p.y));
            }
        foreach (var p in v) { uv.Add(new Vector2(coast.Dist(new Vector2(p.x, p.z), 60f), 0f)); nrm.Add(Vector3.up); }
        for (int i = 0; i < n; i++) { tri.Add(0); tri.Add(1 + (i + 1) % n); tri.Add(1 + i); }
        for (int k = 0; k < Rings.Length - 1; k++)
        {
            int a = 1 + k * n, b = 1 + (k + 1) * n;
            for (int i = 0; i < n; i++)
            {
                int i1 = (i + 1) % n;
                tri.Add(a + i); tri.Add(a + i1); tri.Add(b + i1);
                tri.Add(a + i); tri.Add(b + i1); tri.Add(b + i);
            }
        }
        // faces must point up (front faces are clockwise seen from above)
        if (Vector3.Cross(v[tri[1]] - v[tri[0]], v[tri[2]] - v[tri[0]]).y < 0f)
            for (int i = 0; i < tri.Count; i += 3) { int s = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = s; }
        m.Clear();
        m.indexFormat = IndexFormat.UInt32;
        m.SetVertices(v); m.SetUVs(0, uv); m.SetNormals(nrm); m.SetTriangles(tri, 0);
        m.RecalculateBounds();
        m.UploadMeshData(false);
    }

    // ------------------------------------------------------------------ material

    static Material WaterMaterial(bool reset)
    {
        var mat = AssetDatabase.LoadAssetAtPath<Material>(MatPath);
        if (mat && !reset) return mat;
        if (!mat)
        {
            mat = new Material(Shader.Find("BJKIT/OceanWater"));
            AssetDatabase.CreateAsset(mat, MatPath);
        }
        if (!AssetDatabase.LoadAssetAtPath<Texture2D>(NormalPath)) MakeRipples();
        mat.shader = Shader.Find("BJKIT/OceanWater");
        mat.SetTexture("_NormalMap", AssetDatabase.LoadAssetAtPath<Texture2D>(NormalPath));
        ConfigureMaterial(mat);
        return mat;
    }

    // Values that differ from the shader defaults go here (none yet: the defaults are the look).
    public static void ConfigureMaterial(Material m)
    {
        var s = m.shader;
        for (int i = 0; i < s.GetPropertyCount(); i++)
        {
            string name = s.GetPropertyName(i);
            switch (s.GetPropertyType(i))
            {
                case ShaderPropertyType.Color: m.SetColor(name, s.GetPropertyDefaultVectorValue(i)); break;
                case ShaderPropertyType.Float:
                case ShaderPropertyType.Range: m.SetFloat(name, s.GetPropertyDefaultFloatValue(i)); break;
            }
        }
        EditorUtility.SetDirty(m);
    }

    // Tileable ripple normal map (soft value-noise bumps).
    static void MakeRipples()
    {
        const int N = 256;
        var h = new float[N, N];
        for (int y = 0; y < N; y++)
            for (int x = 0; x < N; x++)
            {
                float u = x / (float)N, w = y / (float)N;
                h[x, y] = SandGround.Fbm(u, w, 6, 4, 70) + 0.35f * SandGround.Noise(u, w, 40, 91);
            }
        var tex = new Texture2D(N, N, TextureFormat.RGB24, false);
        const float strength = 6f;
        for (int y = 0; y < N; y++)
            for (int x = 0; x < N; x++)
            {
                float dx = h[(x + 1) % N, y] - h[(x + N - 1) % N, y];
                float dy = h[x, (y + 1) % N] - h[x, (y + N - 1) % N];
                var nn = new Vector3(-dx * strength, -dy * strength, 1f).normalized;
                tex.SetPixel(x, y, new Color(nn.x * 0.5f + 0.5f, nn.y * 0.5f + 0.5f, nn.z * 0.5f + 0.5f));
            }
        tex.Apply();
        File.WriteAllBytes(FullPath(NormalPath), tex.EncodeToPNG());
        Object.DestroyImmediate(tex);
        SandGround.Import(NormalPath, true);
    }

    // ------------------------------------------------------------------ beach colours

    public static void PaintShore()
    {
        if (!Terrain.activeTerrain || !GameObject.Find(RootName)) return;
        var outline = Outline(Obstacles());
        if (outline == null) return;
        var all = new SegHash();
        for (int i = 0; i < outline.Count; i++) all.Add(outline[i], outline[(i + 1) % outline.Count]);
        Paint(outline, all, new DistField(outline, new Rect(-205f, -136f, 270f, 260f)));
    }

    static TerrainLayer Layer(string layerPath, string albedoPath, Color light, Color dark, int seed, TerrainLayer sand, float normalScale, float smoothness)
    {
        SandGround.WriteAlbedo(albedoPath, light, dark, seed);
        var l = AssetDatabase.LoadAssetAtPath<TerrainLayer>(layerPath);
        if (!l) { l = new TerrainLayer(); AssetDatabase.CreateAsset(l, layerPath); }
        l.diffuseTexture = AssetDatabase.LoadAssetAtPath<Texture2D>(albedoPath);
        l.normalMapTexture = sand.normalMapTexture;
        l.normalScale = normalScale;
        l.tileSize = sand.tileSize;
        l.smoothness = smoothness;
        l.metallic = 0f;
        EditorUtility.SetDirty(l);
        return l;
    }

    // Layers: 0 desert sand, 1 wet sand at the waterline (and the sea bed), 2 pale beach sand.
    static void Paint(List<Vector2> outline, SegHash all, DistField field)
    {
        var terrain = Terrain.activeTerrain; var data = terrain.terrainData;
        var sand = AssetDatabase.LoadAssetAtPath<TerrainLayer>(SandGround.LayerPath);
        if (!sand) { Debug.LogWarning("[Ocean] Run Tools → Board → Apply Sand Ground first."); return; }
        var wet = Layer(WetLayerPath, WetAlbedoPath, new Color(0.64f, 0.56f, 0.46f), new Color(0.54f, 0.47f, 0.38f), 40, sand, 0.15f, 0.3f);
        var beach = Layer(BeachLayerPath, BeachAlbedoPath, new Color(0.93f, 0.88f, 0.79f), new Color(0.86f, 0.80f, 0.70f), 60, sand, 0.3f, 0.05f);
        data.terrainLayers = new[] { sand, wet, beach };

        int res = data.alphamapResolution;
        var a = new float[res, res, 3];
        Vector3 tp = terrain.transform.position, size = data.size;
        for (int y = 0; y < res; y++)
        {
            float z = tp.z + (y + 0.5f) / res * size.z;
            var cross = Crossings(outline, z);
            int ci = 0; bool inside = false;
            for (int x = 0; x < res; x++)
            {
                var p = new Vector2(tp.x + (x + 0.5f) / res * size.x, z);
                while (ci < cross.Count && cross[ci] < p.x) { inside = !inside; ci++; }
                float w = 0f, b = 0f;
                if (inside) w = 1f;
                else
                {
                    float d = field.Sample(p);
                    if (d < 8f) d = all.Dist(p, 8.5f);
                    if (d < BeachBand + 8f)
                    {
                        float n = Mathf.PerlinNoise(p.x * 0.3f, p.y * 0.3f) - 0.5f;
                        float n2 = Mathf.PerlinNoise(p.x * 0.06f + 3f, p.y * 0.06f) - 0.5f;
                        w = 1f - Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(0.6f, WetBand, d + n * 0.8f));
                        b = (1f - Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(BeachBand * 0.6f, BeachBand, d + n2 * 8f))) * (1f - w);
                    }
                }
                a[y, x, 0] = 1f - w - b; a[y, x, 1] = w; a[y, x, 2] = b;
            }
        }
        data.SetAlphamaps(0, 0, a);
        EditorUtility.SetDirty(data);
    }

    static void SandOnly(TerrainData data)
    {
        var sand = AssetDatabase.LoadAssetAtPath<TerrainLayer>(SandGround.LayerPath);
        if (!sand) return;
        data.terrainLayers = new[] { sand };
        int res = data.alphamapResolution;
        var a = new float[res, res, 1];
        for (int y = 0; y < res; y++) for (int x = 0; x < res; x++) a[y, x, 0] = 1f;
        data.SetAlphamaps(0, 0, a);
        EditorUtility.SetDirty(data);
    }

    // ------------------------------------------------------------------ rocks

    // Copies of the fbx's desert rocks along the visible coast: some on the beach, some standing in the shallows.
    static void Rocks(Transform root, Terrain terrain, SegHash coast, List<Vector2> outline, Guard guard)
    {
        var fbx = GameObject.Find("ICTP camp game map assests");
        var models = new List<Transform>();
        foreach (var name in RockModels) { var t = fbx ? fbx.transform.Find(name) : null; if (t) models.Add(t); }
        if (models.Count == 0) { Debug.LogWarning("[Ocean] No rock models found for the coast."); return; }

        // the visible coast, in order
        var pts = new List<Vector2>();
        foreach (var p in outline)
            if (p.y > -30f && p.y < 110f && p.x > -190f && coast.Dist(p, 1f) < 0.5f) pts.Add(p);
        if (pts.Count < 2) return;

        var group = new GameObject("Coast Rocks").transform;
        group.SetParent(root, false);
        var rng = new System.Random(11);
        var placed = new List<Vector3>();
        var clusters = new List<Vector2>();
        float ty = terrain.transform.position.y;
        int tries = 0;
        while (clusters.Count < RockClusters && tries++ < 300)
        {
            var c = pts[rng.Next(pts.Count)];
            bool far = true;
            foreach (var q in clusters) if ((q - c).magnitude < 20f) { far = false; break; }
            if (far) clusters.Add(c);
        }
        foreach (var c in clusters)
        {
            int count = 1 + rng.Next(4);
            var seaward = (Centre - c).normalized;
            var centre = c + seaward * Mathf.Lerp(-2f, 3.5f, (float)rng.NextDouble());
            for (int j = 0; j < count; j++)
            {
                float big = j == 0 ? 1f : 0f;
                var p = centre;
                if (j > 0)
                {
                    float ang = (float)rng.NextDouble() * Mathf.PI * 2f, dist = Mathf.Lerp(2.5f, 5f, (float)rng.NextDouble());
                    p += new Vector2(Mathf.Cos(ang), Mathf.Sin(ang)) * dist;
                }
                TryRock(group, terrain, models, rng, guard, placed, p, Mathf.Lerp(Mathf.Lerp(0.22f, 0.5f, (float)rng.NextDouble()), Mathf.Lerp(0.55f, 0.85f, (float)rng.NextDouble()), big), ty);
            }
        }
    }

    static void TryRock(Transform group, Terrain terrain, List<Transform> models, System.Random rng, Guard guard, List<Vector3> placed, Vector2 p, float k, float ty)
    {
        {
            var model = models[rng.Next(models.Count)];
            float radius = Mathf.Max(model.GetComponent<Renderer>().bounds.extents.x, model.GetComponent<Renderer>().bounds.extents.z) * k;
            if (guard.Clearance(p) < radius) return;
            foreach (var q in placed) if ((new Vector2(q.x, q.y) - p).magnitude < (q.z + radius) * 0.8f) return;

            var rock = Object.Instantiate(model.gameObject, group);
            rock.name = model.name + " (coast)";
            rock.transform.localScale = model.lossyScale * k;
            rock.transform.rotation = Quaternion.Euler((float)rng.NextDouble() * 12f - 6f, (float)rng.NextDouble() * 360f, (float)rng.NextDouble() * 12f - 6f) * model.rotation;
            rock.transform.position = new Vector3(p.x, 0f, p.y);
            var b = rock.GetComponent<Renderer>().bounds;
            float ground = terrain.SampleHeight(new Vector3(p.x, 0f, p.y)) + ty;
            rock.transform.position += Vector3.up * (ground - b.min.y - b.size.y * 0.25f);   // sunk a quarter into the sand
            placed.Add(new Vector3(p.x, p.y, radius));
        }
    }

    static void SetBuried(bool visible)
    {
        foreach (var path in Buried)
        {
            int cut = path.IndexOf('/');
            var top = GameObject.Find(path.Substring(0, cut));
            var t = top ? top.transform.Find(path.Substring(cut + 1)) : null;
            if (!t || t.gameObject.activeSelf == visible) continue;
            Undo.RecordObject(t.gameObject, "Ocean");
            t.gameObject.SetActive(visible);
        }
    }

    // ------------------------------------------------------------------ terrain snapshot

    static string FullPath(string assetPath) { return Path.Combine(Path.GetDirectoryName(Application.dataPath), assetPath); }

    static void SaveSnapshot(Terrain terrain)
    {
        var data = terrain.terrainData; int res = data.heightmapResolution;
        var h = data.GetHeights(0, 0, res, res);
        var plane = terrain.transform.Find("Plane");
        using (var fs = File.Create(FullPath(Snapshot)))
        using (var gz = new GZipStream(fs, CompressionMode.Compress))
        using (var w = new BinaryWriter(gz))
        {
            w.Write(terrain.transform.position.y); w.Write(plane ? plane.position.y : float.NaN); w.Write(res);
            for (int y = 0; y < res; y++) for (int x = 0; x < res; x++) w.Write(h[y, x]);
        }
        AssetDatabase.ImportAsset(Snapshot);
    }

    // Puts the heights, terrain height and sand plane from the snapshot back. False if there is no snapshot.
    static bool RestoreTerrain(Terrain terrain)
    {
        if (!File.Exists(FullPath(Snapshot))) return false;
        var data = terrain.terrainData;
        using (var fs = File.OpenRead(FullPath(Snapshot)))
        using (var gz = new GZipStream(fs, CompressionMode.Decompress))
        using (var r = new BinaryReader(gz))
        {
            float ty = r.ReadSingle(), planeY = r.ReadSingle(); int res = r.ReadInt32();
            if (res != data.heightmapResolution) { Debug.LogError("[Ocean] Snapshot heightmap size differs: not restored."); return false; }
            var h = new float[res, res];
            for (int y = 0; y < res; y++) for (int x = 0; x < res; x++) h[y, x] = r.ReadSingle();
            data.SetHeights(0, 0, h);
            MoveTerrainKeepChildren(terrain, ty - terrain.transform.position.y);
            var plane = terrain.transform.Find("Plane");
            if (plane && !float.IsNaN(planeY))
            {
                Undo.RecordObject(plane, "Restore Terrain");
                plane.position = new Vector3(plane.position.x, planeY, plane.position.z);
            }
        }
        EditorUtility.SetDirty(data);
        return true;
    }

    // Moves the terrain up/down without moving its children (the sand plane under it).
    static void MoveTerrainKeepChildren(Terrain terrain, float dy)
    {
        if (Mathf.Abs(dy) < 1e-4f) return;
        var t = terrain.transform;
        var kids = new List<Transform>(); var pos = new List<Vector3>();
        foreach (Transform c in t) { kids.Add(c); pos.Add(c.position); }
        Undo.RecordObject(t, "Move Terrain");
        t.position += Vector3.up * dy;
        for (int i = 0; i < kids.Count; i++) { Undo.RecordObject(kids[i], "Move Terrain"); kids[i].position = pos[i]; }
    }
}
