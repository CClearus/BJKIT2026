// Tools → Board → Build Mine Mountain
// Replaces the stretched mesas over the mine tunnel (n26 ↔ n25) with a generated low-poly
// mountain range (strata ledges, same faceted look as the back cliffs) and two boarded-up
// mine portals (MinePortal: sealed now, can be opened later). The old props are only hidden;
// Tools → Board → Remove Mine Mountain shows them again.
// The mountain keeps clear of every node and path automatically (only the tunnel link is covered).
using System.Collections.Generic;
using BJKIT.BoardGame;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class MineMountainBuilder
{
    const string RootName = "Mine Mountain";
    const string Folder = "Assets/Board/Mountain";
    const string MeshPath = Folder + "/MineMountain.asset";
    const string PropRoot = "ICTP camp game map assests";
    const string TunnelA = "n26", TunnelB = "n25";

    const float Cell = 2.5f;                                        // facet size (m)
    static readonly Rect Area = new Rect(40f, -110f, 56f, 98f);     // x, z, width, depth (world)
    const float NodeClear = 4.2f;                                   // no rock within 4.2 m of a node centre
    const float PathClear = 2.2f;                                   // ... or 2.2 m of a path
    const float ClearSlope = 3f;                                    // wall steepness there (m up per m)
    const float PortalAlcove = 4f;                                  // half width of the clear rock face around a mouth (m)
    const float PortalSetback = 6.5f;                               // tunnel mouth this far from its node centre (m)
    const float CreaseAngle = 55f;                                  // softer than this = smooth shading                                   // portals turned toward the camera (deg)

    // Old props this replaces (hidden, not deleted).
    static readonly string[] OldProps = {
        "Hill1", "Hill1 (1)", "Hill1 (2)", "Sanded1", "Sanded1 (1)", "Sanded1 (2)", "Cylinder",
        "Rail (1)", "Rail (2)", "Rail (3)", "Rail (4)", "Rail (7)",
        "MineCart", "MineCart (1)", "MineCart2", "MineCart2 (1)" };

    struct Blob
    {
        public float x, z, rx, rz, h, rot, flat;
        public Blob(float x, float z, float rx, float rz, float h, float rot, float flat)
        { this.x = x; this.z = z; this.rx = rx; this.rz = rz; this.h = h; this.rot = rot; this.flat = flat; }
    }

    // The range: soft ellipses (world x, z, radius x, radius z, height, turn, flat).
    // flat 0 = pointed peak, 1 = mesa (flat top, steep cliff walls).
    static readonly Blob[] Blobs = {
        new Blob(58f,   -94f, 30f,  15f,  24f,  0f,  1f),   // back tier, joins the cliffs
        new Blob(69f,   -75f, 10f,  10f,  27f,  0f,  1f),   // top tier (summit butte)
        new Blob(63f,   -67f, 18f,  19f,  16f,  0f,  1f),   // main massif
        new Blob(68f,   -46f, 12f,  10f,  11f, -25f, 1f),   // middle mesa
        new Blob(54f,   -55f, 6.5f, 9.5f, 7f,   10f, 1f),   // west shoulder
        new Blob(75.5f, -27.5f, 7f, 11.5f, 12f,  0f,  1f),  // tunnel mesa (the mine runs under it)
    };

    class Portal { public Vector3 pos; public Vector3 fwd; public string node; public string name; public float scale = 1f; }

    static List<Vector2> nodePts;
    static List<Vector4> segs;       // paths to keep clear (x1, z1, x2, z2)
    static Vector4 tunnelSeg;       // from TunnelA (x, y) to TunnelB (z, w)
    static List<Portal> portals;
    static Terrain terrain;

    // ---------------------------------------------------------------- menu

    [MenuItem("Tools/Board/Build Mine Mountain")]
    public static void Build()
    {
        terrain = Terrain.activeTerrain;
        if (!terrain) { Debug.LogError("[MineMountain] No terrain in the scene."); return; }
        if (!CollectBoard()) return;

        var old = GameObject.Find(RootName);
        if (old) Undo.DestroyObjectImmediate(old);
        HideOldProps(true);
        EnsureFolder();

        var mats = new Mats();
        var root = new GameObject(RootName);
        Undo.RegisterCreatedObjectUndo(root, "Build Mine Mountain");

        portals = new List<Portal>();
        PlacePortal(TunnelA, TunnelB);
        PlacePortal(TunnelB, TunnelA);

        // Mountain mesh (+ rock meshes as sub-assets).
        AssetDatabase.DeleteAsset(MeshPath);
        var mesh = BuildMountainMesh(mats);
        AssetDatabase.CreateAsset(mesh, MeshPath);
        var rocks = new Mesh[3];
        for (int i = 0; i < rocks.Length; i++)
        {
            rocks[i] = RockMesh(17 + i * 31);
            rocks[i].name = "MineRock" + i;
            AssetDatabase.AddObjectToAsset(rocks[i], MeshPath);
        }
        AssetDatabase.SaveAssets();

        var mountain = new GameObject("Mountain");
        mountain.transform.SetParent(root.transform, false);
        mountain.AddComponent<MeshFilter>().sharedMesh = mesh;
        mountain.AddComponent<MeshRenderer>().sharedMaterials = mats.Mountain;
        GameObjectUtility.SetStaticEditorFlags(mountain, StaticEditorFlags.BatchingStatic);

        var mm = root.AddComponent<MineMountain>();
        var list = new List<MinePortal>();
        foreach (var p in portals) list.Add(BuildPortal(root.transform, p, mats, rocks));
        mm.portals = list.ToArray();

        Scree(root.transform, mats, rocks);

        EditorSceneManager.MarkSceneDirty(root.scene);
        var msg = "[MineMountain] Built: " + mesh.triangles.Length / 3 + " triangles; portals:";
        foreach (var p in portals) msg += " " + p.name + " " + p.pos.ToString("F1");
        Debug.Log(msg);
    }

    [MenuItem("Tools/Board/Remove Mine Mountain")]
    public static void Remove()
    {
        var old = GameObject.Find(RootName);
        if (old) Undo.DestroyObjectImmediate(old);
        HideOldProps(false);
        EditorSceneManager.MarkSceneDirty(UnityEngine.SceneManagement.SceneManager.GetActiveScene());
    }

    static void HideOldProps(bool hide)
    {
        var pr = GameObject.Find(PropRoot);
        if (!pr) return;
        foreach (var n in OldProps)
        {
            var t = pr.transform.Find(n);
            if (!t) continue;
            Undo.RecordObject(t.gameObject, hide ? "Hide old mesas" : "Show old mesas");
            t.gameObject.SetActive(!hide);
        }
    }

    static void EnsureFolder()
    {
        if (!AssetDatabase.IsValidFolder("Assets/Board")) AssetDatabase.CreateFolder("Assets", "Board");
        if (!AssetDatabase.IsValidFolder(Folder)) AssetDatabase.CreateFolder("Assets/Board", "Mountain");
    }

    // ---------------------------------------------------------------- board clearance

    static bool CollectBoard()
    {
        nodePts = new List<Vector2>();
        segs = new List<Vector4>();
        var nodes = Object.FindObjectsByType<BoardNode>();
        BoardNode a = null, b = null;
        var seen = new HashSet<string>();
        foreach (var n in nodes)
        {
            var p = n.transform.position;
            nodePts.Add(new Vector2(p.x, p.z));
            if (n.id == TunnelA) a = n;
            if (n.id == TunnelB) b = n;
            foreach (var l in n.links)
            {
                if (!l) continue;
                string key = string.CompareOrdinal(n.id, l.id) < 0 ? n.id + "-" + l.id : l.id + "-" + n.id;
                if (!seen.Add(key)) continue;
                var q = l.transform.position;
                var s = new Vector4(p.x, p.z, q.x, q.z);
                bool tunnel = (n.id == TunnelA && l.id == TunnelB) || (n.id == TunnelB && l.id == TunnelA);
                if (tunnel) tunnelSeg = n.id == TunnelA ? s : new Vector4(q.x, q.z, p.x, p.z);
                else segs.Add(s);
            }
        }
        if (!a || !b) { Debug.LogError("[MineMountain] Tunnel nodes " + TunnelA + " / " + TunnelB + " not found."); return false; }
        return true;
    }

    static float SegDist(Vector4 s, float x, float z)
    {
        var a = new Vector2(s.x, s.y); var b = new Vector2(s.z, s.w); var p = new Vector2(x, z);
        var ab = b - a;
        float t = Mathf.Clamp01(Vector2.Dot(p - a, ab) / Mathf.Max(ab.sqrMagnitude, 1e-4f));
        return Vector2.Distance(p, a + ab * t);
    }

    static float Smooth(float a, float b, float x) => Mathf.SmoothStep(0f, 1f, Mathf.InverseLerp(a, b, x));

    static float Ground(float x, float z) =>
        terrain.SampleHeight(new Vector3(x, 0f, z)) + terrain.transform.position.y;

    static float Hash(int i, int j, int k)
    {
        float v = Mathf.Sin(i * 127.1f + j * 311.7f + k * 74.7f) * 43758.5453f;
        return v - Mathf.Floor(v);
    }

    // ---------------------------------------------------------------- height field

    static float RawHeight(float x, float z)
    {
        float best = 0f;
        float wobble = 1f + 0.24f * (Mathf.PerlinNoise(x * 0.06f + 7.3f, z * 0.06f + 1.1f) - 0.5f);
        foreach (var b in Blobs)
        {
            float a = -b.rot * Mathf.Deg2Rad, c = Mathf.Cos(a), s = Mathf.Sin(a);
            float dx = x - b.x, dz = z - b.z;
            float lx = dx * c - dz * s, lz = dx * s + dz * c;
            float d = Mathf.Sqrt((lx / b.rx) * (lx / b.rx) + (lz / b.rz) * (lz / b.rz)) * wobble;
            if (d >= 1f) continue;
            float cone = Mathf.Pow(1f - Mathf.Pow(d, 1.5f), 1.2f);
            float mesa = Mathf.Pow(Mathf.Clamp01((1f - d) / 0.3f), 1.25f);   // steep wall, crisp rim, flat top
            best = Mathf.Max(best, b.h * Mathf.Lerp(cone, mesa, b.flat));
        }
        return best;
    }

    static float Height(float x, float z, bool cuts)
    {
        float h = RawHeight(x, z);
        if (h <= 0f) return 0f;
        // Near nodes/paths the rock drops as a steep wall (keeps the mesa tops flat).
        foreach (var n in nodePts) h = Mathf.Min(h, (Vector2.Distance(n, new Vector2(x, z)) - NodeClear) * ClearSlope);
        foreach (var s in segs) h = Mathf.Min(h, (SegDist(s, x, z) - PathClear) * ClearSlope);
        if (h <= 0f) return 0f;
        if (cuts && portals != null)
            foreach (var p in portals)
            {
                var d = new Vector3(x - p.pos.x, 0f, z - p.pos.z);
                var right = new Vector3(p.fwd.z, 0f, -p.fwd.x);
                float lx = Vector3.Dot(d, right), lz = Vector3.Dot(d, p.fwd);
                // Alcove: in front of the mouth the rock is gone, behind it a steep face rises (frame sits flush).
                float wall = Mathf.Max(0f, -lz - 0.4f) * 4f;
                float edge = Mathf.InverseLerp(PortalAlcove, PortalAlcove + 2.5f, Mathf.Abs(lx));   // 0 inside, 1 beside it
                h = Mathf.Min(h, Mathf.Lerp(wall, 999f, edge));
            }
        return h;
    }

    // ---------------------------------------------------------------- mountain mesh

    static Mesh BuildMountainMesh(Mats mats)
    {
        int nx = Mathf.CeilToInt(Area.width / Cell) + 1, nz = Mathf.CeilToInt(Area.height / Cell) + 1;
        var P = new Vector3[nx, nz];
        var H = new float[nx, nz];
        for (int i = 0; i < nx; i++)
            for (int j = 0; j < nz; j++)
            {
                bool edge = i == 0 || j == 0 || i == nx - 1 || j == nz - 1;
                float jx = edge ? 0f : (Hash(i, j, 1) - 0.5f) * Cell * 0.45f;
                float jz = edge ? 0f : (Hash(i, j, 2) - 0.5f) * Cell * 0.45f;
                float x = Area.x + i * Cell + jx, z = Area.y + j * Cell + jz;
                float h = Height(x, z, true);
                H[i, j] = h;
                P[i, j] = new Vector3(x, h > 0.05f ? Ground(x, z) + h : Ground(x, z) - 0.8f, z);
            }

        // Faces first; then each corner gets the average normal of the neighbouring faces of the
        // same material that bend less than CreaseAngle (smooth walls, hard rim, like the fbx mesas).
        var faces = new List<int[]>();     // ai, aj, bi, bj, ci, cj, material
        var fn = new List<Vector3>();
        var byVert = new Dictionary<int, List<int>>();
        System.Action<int, int, int, int, int, int> tri = (ai, aj, bi, bj, ci, cj) =>
        {
            float ha = H[ai, aj], hb = H[bi, bj], hc = H[ci, cj];
            if (ha <= 0.05f && hb <= 0.05f && hc <= 0.05f) return;
            Vector3 a = P[ai, aj], b = P[bi, bj], c = P[ci, cj];
            var n = Vector3.Cross(b - a, c - a).normalized;
            float avg = (ha + hb + hc) / 3f;
            int mi = avg > 1.5f && n.y > 0.92f ? Mats.Cap : Mats.Wall;
            int f = faces.Count;
            faces.Add(new[] { ai, aj, bi, bj, ci, cj, mi });
            fn.Add(n);
            foreach (int key in new[] { ai * nz + aj, bi * nz + bj, ci * nz + cj })
            {
                List<int> l;
                if (!byVert.TryGetValue(key, out l)) byVert[key] = l = new List<int>();
                l.Add(f);
            }
        };

        for (int i = 0; i < nx - 1; i++)
            for (int j = 0; j < nz - 1; j++)
            {
                if (Hash(i, j, 3) < 0.5f)
                {
                    tri(i, j, i, j + 1, i + 1, j + 1);
                    tri(i, j, i + 1, j + 1, i + 1, j);
                }
                else
                {
                    tri(i, j, i, j + 1, i + 1, j);
                    tri(i, j + 1, i + 1, j + 1, i + 1, j);
                }
            }

        int nm = mats.Mountain.Length;
        var tris = new List<int>[nm];
        for (int m = 0; m < nm; m++) tris[m] = new List<int>();
        var verts = new List<Vector3>();
        var norms = new List<Vector3>();
        float creaseCos = Mathf.Cos(CreaseAngle * Mathf.Deg2Rad);
        for (int f = 0; f < faces.Count; f++)
        {
            var fc = faces[f];
            int v = verts.Count;
            for (int k = 0; k < 3; k++)
            {
                int i = fc[k * 2], j = fc[k * 2 + 1];
                var sum = Vector3.zero;
                foreach (int g in byVert[i * nz + j])
                    if (faces[g][6] == fc[6] && Vector3.Dot(fn[g], fn[f]) >= creaseCos) sum += fn[g];
                verts.Add(P[i, j]);
                norms.Add(sum.sqrMagnitude > 1e-6f ? sum.normalized : fn[f]);
            }
            tris[fc[6]].Add(v); tris[fc[6]].Add(v + 1); tris[fc[6]].Add(v + 2);
        }

        var mesh = new Mesh { name = "MineMountain" };
        mesh.indexFormat = verts.Count > 65000 ? UnityEngine.Rendering.IndexFormat.UInt32 : UnityEngine.Rendering.IndexFormat.UInt16;
        mesh.SetVertices(verts);
        mesh.SetNormals(norms);
        mesh.subMeshCount = nm;
        for (int m = 0; m < nm; m++) mesh.SetTriangles(tris[m], m);
        mesh.RecalculateBounds();
        return mesh;
    }

    // Low-poly boulder: jittered icosahedron, flat bottom, flat shaded.
    static Mesh RockMesh(int seed)
    {
        float t = (1f + Mathf.Sqrt(5f)) / 2f;
        var v = new[] {
            new Vector3(-1, t, 0), new Vector3(1, t, 0), new Vector3(-1, -t, 0), new Vector3(1, -t, 0),
            new Vector3(0, -1, t), new Vector3(0, 1, t), new Vector3(0, -1, -t), new Vector3(0, 1, -t),
            new Vector3(t, 0, -1), new Vector3(t, 0, 1), new Vector3(-t, 0, -1), new Vector3(-t, 0, 1) };
        int[] f = { 0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11, 1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8,
                    3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9, 4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1 };
        for (int i = 0; i < v.Length; i++)
        {
            float r = 0.75f + 0.45f * Hash(seed, i, 5);
            var p = v[i].normalized * r * 0.5f;
            p.y *= 0.7f;
            if (p.y < -0.12f) p.y = -0.12f - (p.y + 0.12f) * 0.15f;
            v[i] = p;
        }
        var verts = new List<Vector3>(); var norms = new List<Vector3>(); var idx = new List<int>();
        for (int i = 0; i < f.Length; i += 3)
        {
            Vector3 a = v[f[i]], b = v[f[i + 2]], c = v[f[i + 1]];   // clockwise for Unity
            var n = Vector3.Cross(b - a, c - a).normalized;
            int k = verts.Count;
            verts.Add(a); verts.Add(b); verts.Add(c);
            norms.Add(n); norms.Add(n); norms.Add(n);
            idx.Add(k); idx.Add(k + 1); idx.Add(k + 2);
        }
        var m = new Mesh();
        m.SetVertices(verts); m.SetNormals(norms); m.SetTriangles(idx, 0); m.RecalculateBounds();
        return m;
    }

    // ---------------------------------------------------------------- portals

    // A tunnel mouth on the path line, PortalSetback from its node, facing straight back down the path.
    static void PlacePortal(string fromId, string toId)
    {
        bool fromIsA = fromId == TunnelA;
        var a = fromIsA ? new Vector2(tunnelSeg.x, tunnelSeg.y) : new Vector2(tunnelSeg.z, tunnelSeg.w);
        var b = fromIsA ? new Vector2(tunnelSeg.z, tunnelSeg.w) : new Vector2(tunnelSeg.x, tunnelSeg.y);
        var dir = (b - a).normalized;
        var p = a + dir * Mathf.Min(PortalSetback, Vector2.Distance(a, b) * 0.4f);
        portals.Add(new Portal { pos = new Vector3(p.x, Ground(p.x, p.y), p.y), fwd = new Vector3(-dir.x, 0f, -dir.y), node = fromId,
                                 name = "Tunnel Portal (" + fromId + ")", scale = 0.85f });
    }

    static GameObject Part(string name, Transform parent, PrimitiveType type, Vector3 pos, Vector3 size, Vector3 euler, Material m)
    {
        var g = GameObject.CreatePrimitive(type);
        g.name = name;
        Object.DestroyImmediate(g.GetComponent<Collider>());
        g.transform.SetParent(parent, false);
        g.transform.localPosition = pos;
        g.transform.localEulerAngles = euler;
        g.transform.localScale = size;
        g.GetComponent<MeshRenderer>().sharedMaterial = m;
        return g;
    }

    static GameObject Group(string name, Transform parent)
    {
        var g = new GameObject(name);
        g.transform.SetParent(parent, false);
        return g;
    }

    static MinePortal BuildPortal(Transform root, Portal p, Mats mats, Mesh[] rocks)
    {
        var g = new GameObject(p.name);
        g.transform.SetParent(root, false);
        g.transform.position = p.pos;
        g.transform.rotation = Quaternion.LookRotation(p.fwd, Vector3.up);
        g.transform.localScale = Vector3.one * p.scale;
        var t = g.transform;
        // which local side faces the camera (+Z world)
        float side = Vector3.Dot(t.right, Vector3.forward) >= 0f ? 1f : -1f;

        // Timber frame (always there)
        var frame = Group("Frame", t).transform;
        Part("Hole", frame, PrimitiveType.Cube, new Vector3(0f, 2.0f, -1.6f), new Vector3(3.4f, 4.2f, 3.0f), Vector3.zero, mats.Hole);
        Part("Post L", frame, PrimitiveType.Cube, new Vector3(-1.95f, 2.15f, 0f), new Vector3(0.55f, 4.5f, 0.55f), new Vector3(0f, 0f, 1.5f), mats.Timber);
        Part("Post R", frame, PrimitiveType.Cube, new Vector3(1.95f, 2.15f, 0f), new Vector3(0.55f, 4.5f, 0.55f), new Vector3(0f, 0f, -1.2f), mats.Timber);
        Part("Header", frame, PrimitiveType.Cube, new Vector3(0f, 4.55f, 0.05f), new Vector3(5.2f, 0.7f, 0.75f), new Vector3(0f, 0f, 1f), mats.Timber);
        Part("Roof", frame, PrimitiveType.Cube, new Vector3(0f, 4.95f, -1.4f), new Vector3(5.4f, 0.3f, 3.2f), new Vector3(-8f, 0f, 0f), mats.Timber);
        Part("Brace L", frame, PrimitiveType.Cube, new Vector3(-1.45f, 3.95f, 0.05f), new Vector3(0.28f, 1.1f, 0.3f), new Vector3(0f, 0f, -45f), mats.Timber);
        Part("Brace R", frame, PrimitiveType.Cube, new Vector3(1.45f, 3.95f, 0.05f), new Vector3(0.28f, 1.1f, 0.3f), new Vector3(0f, 0f, 45f), mats.Timber);
        // rock cheeks either side so the frame sits in the rock
        Rock(frame, rocks[0], mats.RockA, new Vector3(-3.2f, 0.2f, -0.6f), 2.6f, 20f);
        Rock(frame, rocks[1], mats.RockB, new Vector3(3.3f, 0.2f, -0.8f), 2.3f, 140f);

        // Sealed: planks, X boards, sign
        var sealedParts = Group("Sealed", t).transform;
        float[] ys = { 0.5f, 1.2f, 1.9f, 2.6f, 3.3f };
        for (int i = 0; i < ys.Length; i++)
            Part("Plank " + (i + 1), sealedParts, PrimitiveType.Cube, new Vector3((Hash(i, 7, 9) - 0.5f) * 0.3f, ys[i], 0.32f),
                 new Vector3(3.7f, 0.52f, 0.14f), new Vector3(0f, 0f, (Hash(i, 3, 9) - 0.5f) * 7f), i % 2 == 0 ? mats.Plank : mats.Plank2);
        Part("Board X1", sealedParts, PrimitiveType.Cube, new Vector3(0f, 1.95f, 0.45f), new Vector3(4.7f, 0.42f, 0.12f), new Vector3(0f, 0f, 41f), mats.Plank);
        Part("Board X2", sealedParts, PrimitiveType.Cube, new Vector3(0f, 1.95f, 0.5f), new Vector3(4.7f, 0.42f, 0.12f), new Vector3(0f, 0f, -41f), mats.Plank2);
        bool cart = p.node == TunnelB;   // the mine cart waits at the n25 tunnel mouth (user's choice)
        float signY = cart ? 3.4f : 2.05f; // above the cart there
        var sign = Part("Sign", sealedParts, PrimitiveType.Cube, new Vector3(0f, signY, 0.62f), new Vector3(2.7f, 0.95f, 0.1f), new Vector3(0f, 0f, 3f), mats.Sign);
        Label(sign.transform.parent, "CLOSED", new Vector3(0f, signY, 0.69f), new Vector3(0f, 0f, 3f), 2.2f, mats);
        if (!cart)
        {
            Rock(sealedParts, rocks[2], mats.RockA, new Vector3(-side * 1.0f, 0f, 0.9f), 1.1f, 60f);
            Rock(sealedParts, rocks[0], mats.RockB, new Vector3(side * 1.3f, 0f, 1.0f), 0.8f, 200f);
        }

        // Open: rails running into the dark
        var openParts = Group("Open", t).transform;
        Part("Rail L", openParts, PrimitiveType.Cube, new Vector3(-0.6f, 0.12f, -0.5f), new Vector3(0.14f, 0.14f, 6f), Vector3.zero, mats.Metal);
        Part("Rail R", openParts, PrimitiveType.Cube, new Vector3(0.6f, 0.12f, -0.5f), new Vector3(0.14f, 0.14f, 6f), Vector3.zero, mats.Metal);
        for (int i = 0; i < 6; i++)
            Part("Sleeper " + (i + 1), openParts, PrimitiveType.Cube, new Vector3(0f, 0.04f, 2.2f - i * 1.0f), new Vector3(1.8f, 0.1f, 0.35f), Vector3.zero, mats.Timber);
        Lamp(openParts, new Vector3(0f, 3.6f, -0.6f), mats);   // lamp inside the mouth
        openParts.gameObject.SetActive(false);

        // Lantern on the camera side + a prop on the far side
        var lamp = Group("Lantern", t).transform;
        lamp.localPosition = new Vector3(side * 2.3f, 0f, 0.7f);   // just inside the notch in the rock
        Part("Pole", lamp, PrimitiveType.Cube, new Vector3(0f, 1.3f, 0f), new Vector3(0.18f, 2.6f, 0.18f), Vector3.zero, mats.Timber);
        Part("Arm", lamp, PrimitiveType.Cube, new Vector3(-side * 0.35f, 2.5f, 0f), new Vector3(0.8f, 0.14f, 0.14f), Vector3.zero, mats.Timber);
        Lamp(lamp, new Vector3(-side * 0.65f, 2.15f, 0f), mats);

        if (cart)
        {
            // rails straight out of the mouth along the path, cart waiting on them (stops short of the node token)
            Track(t, 0f, 4.0f, mats);
            Cart(t, new Vector3(0f, 0f, 2.7f));
        }
        else
        {
            var g2 = Group("Barrel + Crate", t).transform;
            g2.localPosition = new Vector3(-side * 2.0f, 0f, 0.9f);
            Part("Barrel", g2, PrimitiveType.Cylinder, new Vector3(0f, 0.6f, 0f), new Vector3(0.9f, 0.6f, 0.9f), Vector3.zero, mats.Timber);
            Part("Crate", g2, PrimitiveType.Cube, new Vector3(side * 0.2f, 0.5f, 1.1f), Vector3.one * 1.0f, new Vector3(0f, 18f, 0f), mats.Plank2);
        }

        var mp = g.AddComponent<MinePortal>();
        mp.sealedParts = sealedParts.gameObject;
        mp.openParts = openParts.gameObject;
        mp.open = false;
        return mp;
    }

    // Rail track leaving a mine mouth: centred at local x, from just outside the planks out to `length`.
    static void Track(Transform parent, float x, float length, Mats mats)
    {
        var track = Group("Track", parent).transform;
        float mid = 0.6f + length * 0.5f;
        Part("Rail L", track, PrimitiveType.Cube, new Vector3(x - 0.6f, 0.12f, mid), new Vector3(0.14f, 0.14f, length), Vector3.zero, mats.Metal);
        Part("Rail R", track, PrimitiveType.Cube, new Vector3(x + 0.6f, 0.12f, mid), new Vector3(0.14f, 0.14f, length), Vector3.zero, mats.Metal);
        int n = Mathf.Max(2, Mathf.RoundToInt(length / 0.95f));
        for (int i = 0; i < n; i++)
            Part("Sleeper " + (i + 1), track, PrimitiveType.Cube, new Vector3(x + (Hash(i, 2, 4) - 0.5f) * 0.2f, 0.05f, 1.0f + i * 0.95f),
                 new Vector3(1.8f, 0.1f, 0.35f), new Vector3(0f, (Hash(i, 5, 4) - 0.5f) * 10f, 0f), mats.Timber);
    }

    static void Lamp(Transform parent, Vector3 pos, Mats mats)
    {
        Part("Lamp Cap", parent, PrimitiveType.Cube, pos + new Vector3(0f, 0.28f, 0f), new Vector3(0.42f, 0.1f, 0.42f), Vector3.zero, mats.Metal);
        Part("Lamp", parent, PrimitiveType.Cube, pos, new Vector3(0.32f, 0.45f, 0.32f), new Vector3(0f, 45f, 0f), mats.Glow);
    }

    static void Rock(Transform parent, Mesh mesh, Material m, Vector3 pos, float size, float yaw)
    {
        var g = new GameObject("Rock");
        g.transform.SetParent(parent, false);
        g.transform.localPosition = pos;
        g.transform.localEulerAngles = new Vector3(0f, yaw, 0f);
        g.transform.localScale = new Vector3(size * 1.15f, size, size);
        g.AddComponent<MeshFilter>().sharedMesh = mesh;
        g.AddComponent<MeshRenderer>().sharedMaterial = m;
    }

    static void Label(Transform parent, string text, Vector3 pos, Vector3 euler, float width, Mats mats)
    {
        var g = new GameObject("Text " + text);
        g.transform.SetParent(parent, false);
        g.transform.localPosition = pos;
        g.transform.localRotation = Quaternion.Euler(euler) * Quaternion.Euler(0f, 180f, 0f);   // TextMesh reads along -Z
        var tm = g.AddComponent<TextMesh>();
        tm.text = text;
        tm.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        tm.fontSize = 64;
        tm.characterSize = 0.1f;
        tm.fontStyle = FontStyle.Bold;
        tm.anchor = TextAnchor.MiddleCenter;
        tm.alignment = TextAlignment.Center;
        tm.color = new Color(0.62f, 0.09f, 0.07f);
        var r = g.GetComponent<MeshRenderer>();
        r.sharedMaterial = mats.Text(tm.font);
        r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        // scale to the wanted width
        float w = r.bounds.size.x;
        if (w > 0.01f) g.transform.localScale *= width / w;
    }

    static void Cart(Transform parent, Vector3 localPos)
    {
        var pr = GameObject.Find(PropRoot);
        var src = pr ? pr.transform.Find("MineCart (2)") : null;
        if (!src) return;
        var c = Object.Instantiate(src.gameObject);
        c.name = "Mine Cart";
        c.SetActive(true);
        c.transform.SetParent(parent, true);
        c.transform.localPosition = localPos;
        c.transform.rotation = Quaternion.LookRotation(parent.forward, Vector3.up) * Quaternion.Euler(-90f, 0f, 0f);
        var w = c.transform.position;
        // rest the wheels on the sand
        float bottom = float.MaxValue;
        foreach (var rr in c.GetComponentsInChildren<Renderer>()) bottom = Mathf.Min(bottom, rr.bounds.min.y);
        c.transform.position += Vector3.up * (Ground(w.x, w.z) - bottom);
    }


    // Boulders scattered along the foot of the range (never on a node or path).
    static void Scree(Transform root, Mats mats, Mesh[] rocks)
    {
        var g = Group("Scree", root).transform;
        var placed = new List<Vector2>();
        var allSegs = new List<Vector4>(segs) { tunnelSeg };
        int made = 0;
        for (int k = 0; k < 2000 && made < 26; k++)
        {
            float x = Area.x + Hash(k, 1, 11) * Area.width, z = Area.y + Hash(k, 2, 13) * Area.height;
            float h = Height(x, z, true);
            if (h < 0.05f || h > 1.6f) continue;
            var q = new Vector2(x, z);
            bool ok = true;
            foreach (var n in nodePts) if (Vector2.Distance(n, q) < 5.5f) { ok = false; break; }
            if (ok) foreach (var s in allSegs) if (SegDist(s, x, z) < 3.2f) { ok = false; break; }
            if (ok) foreach (var p in portals) if (Vector2.Distance(new Vector2(p.pos.x, p.pos.z), q) < 5f) { ok = false; break; }
            if (ok) foreach (var o in placed) if (Vector2.Distance(o, q) < 3.2f) { ok = false; break; }
            if (!ok) continue;
            placed.Add(q);
            float size = 0.9f + Hash(k, 3, 17) * 1.6f;
            var r = new GameObject("Boulder " + (++made));
            r.transform.SetParent(g, false);
            r.transform.position = new Vector3(x, Ground(x, z) + h * 0.5f - 0.1f * size, z);
            r.transform.rotation = Quaternion.Euler(0f, Hash(k, 4, 19) * 360f, 0f);
            r.transform.localScale = new Vector3(size * 1.2f, size, size);
            r.AddComponent<MeshFilter>().sharedMesh = rocks[k % rocks.Length];
            r.AddComponent<MeshRenderer>().sharedMaterial = k % 3 == 0 ? mats.RockB : mats.RockA;
        }
    }

    // ---------------------------------------------------------------- materials

    class Mats
    {
        public const int Wall = 0, Cap = 1;
        public Material RockA, RockB, Timber, Plank, Plank2, Sign, Hole, Metal, Glow;
        public Material[] Mountain;

        public Mats()
        {
            RockA  = AssetDatabase.LoadAssetAtPath<Material>("Assets/didy/Sand Stone.mat");
            RockB  = Mat("Mine_RockB",  new Color(0.60f, 0.35f, 0.24f), 0.10f);
            Timber = Mat("Mine_Timber", new Color(0.42f, 0.28f, 0.17f), 0.15f);
            Plank  = Mat("Mine_Plank",  new Color(0.62f, 0.44f, 0.27f), 0.15f);
            Plank2 = Mat("Mine_Plank2", new Color(0.52f, 0.36f, 0.21f), 0.15f);
            Sign   = Mat("Mine_Sign",   new Color(0.93f, 0.85f, 0.66f), 0.2f);
            Hole   = Mat("Mine_Hole",   new Color(0.04f, 0.035f, 0.03f), 0f);
            Metal  = Mat("Mine_Metal",  new Color(0.36f, 0.33f, 0.33f), 0.45f);
            Glow   = Mat("Mine_Lamp",   new Color(1f, 0.8f, 0.45f), 0.3f, new Color(4f, 2.3f, 0.8f));
            Mountain = new[] { RockA, AssetDatabase.LoadAssetAtPath<Material>("Assets/didy/Pharoh.mat") };
        }

        // Sign letters: BJKIT/SignText (depth-tested; the built-in GUI/Text Shader shows through the rock).
        public Material Text(Font font)
        {
            string path = Folder + "/Mine_SignText.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (!m)
            {
                m = new Material(Shader.Find("BJKIT/SignText"));
                AssetDatabase.CreateAsset(m, path);
            }
            m.shader = Shader.Find("BJKIT/SignText");
            m.mainTexture = font.material.mainTexture;
            EditorUtility.SetDirty(m);
            return m;
        }

        static Material Mat(string name, Color c, float smooth, Color? emission = null)
        {
            string path = Folder + "/" + name + ".mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (!m)
            {
                m = new Material(Shader.Find("Universal Render Pipeline/Lit"));
                AssetDatabase.CreateAsset(m, path);
            }
            m.SetColor("_BaseColor", c);
            m.SetFloat("_Smoothness", smooth);
            m.SetFloat("_Metallic", 0f);
            if (emission.HasValue)
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", emission.Value);
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None;
            }
            EditorUtility.SetDirty(m);
            return m;
        }
    }
}
