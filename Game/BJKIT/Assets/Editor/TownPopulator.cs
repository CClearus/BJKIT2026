using System.Collections.Generic;
using System.IO;
using BJKIT.BoardGame;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

// Tools -> Board -> Populate Town
// Fills the saloon town around the start node: extra buildings (copies of the fbx ones), barrels, crates,
// hitching rails, a well, wagons, lamp posts, cacti and little cowboy villagers. Everything sits under
// Props/Town life, keeps clear of nodes, paths and existing props, and has no colliders.
// Run again to rebuild (the old "Town life" is deleted first). Tools -> Board -> Remove Town Life removes it.
public static class TownPopulator
{
    const string GroupName = "Town life";
    const string MatDir = "Assets/Board/Town";
    const float Radius = 40f;       // town size around the start node
    const float PathClear = 2.6f;  // from a path centre line (ribbon half width 1.1)
    const float NodeClear = 4.6f;

    static System.Random rng;
    static Terrain terrain;
    static List<Rect> blocked;           // existing props + what we add
    static List<Vector2> pathPts;        // sampled points along every link
    static List<Vector2> nodePts;
    static Vector2 centre;

    [MenuItem("Tools/Board/Remove Town Life")]
    public static void Remove()
    {
        var old = GameObject.Find(GroupName);
        if (old) Undo.DestroyObjectImmediate(old);
        EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());
    }

    [MenuItem("Tools/Board/Populate Town")]
    public static void Populate()
    {
        var board = Object.FindFirstObjectByType<Board>();
        var props = GameObject.Find(HierarchyOrganizer.PropRootName);
        terrain = Terrain.activeTerrain;
        if (!board || !board.startNode || !props || !terrain) { Debug.LogError("[Town] Board / start node / Props / terrain not found."); return; }
        bool first = !GameObject.Find(GroupName);
        Remove();
        rng = new System.Random(11);
        Directory.CreateDirectory(MatDir);

        var start = board.startNode.transform.position;
        centre = new Vector2(start.x, start.z);

        // --- what is already there
        nodePts = new List<Vector2>(); pathPts = new List<Vector2>();
        foreach (var n in Object.FindObjectsByType<BoardNode>(FindObjectsSortMode.None))
        {
            var a = XZ(n.transform.position); nodePts.Add(a);
            foreach (var l in n.links)
            {
                if (!l) continue;
                var b = XZ(l.transform.position);
                int k = Mathf.CeilToInt((b - a).magnitude);
                for (int i = 0; i <= k; i++) pathPts.Add(Vector2.Lerp(a, b, k == 0 ? 0 : i / (float)k));
            }
        }
        blocked = new List<Rect>();
        foreach (var r in props.GetComponentsInChildren<Renderer>())
        {
            if (!r.enabled || !r.gameObject.activeInHierarchy) continue;
            if (r.transform.IsChildOf(props.transform) && InFolder(r.transform, props.transform, "Background cliffs")) continue;
            var b = r.bounds;
            if (b.size.x > 90f || b.size.z > 90f) continue; // ground planes
            if (Vector2.Distance(XZ(b.center), centre) > Radius + 40f) continue;
            blocked.Add(Rect2(b, 0.8f));
        }
        foreach (var mr in Object.FindObjectsByType<MineMountain>(FindObjectsSortMode.None))
            foreach (var r in mr.GetComponentsInChildren<Renderer>()) blocked.Add(Rect2(r.bounds, 1f));

        // --- build
        var root = new GameObject(GroupName);
        Undo.RegisterCreatedObjectUndo(root, "Populate Town");
        root.transform.SetParent(props.transform, false);
        var gBuild = Folder(root, "Buildings");
        var gStuff = Folder(root, "Barrels & crates");
        var gSet = Folder(root, "Street furniture");
        var gPlant = Folder(root, "Plants");

        var m = Mats();
        if (first) Tighten(props.transform, 0.55f);
        Buildings(gBuild, props.transform, 10);
        Clutter(gStuff, m);
        Furniture(gSet, m, board);
        Plants(gPlant, props.transform, 16);

        EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());
        Debug.Log("[Town] Populated: " + root.GetComponentsInChildren<Renderer>().Length + " renderers under '" + GroupName + "'.");
    }

    // ---------------------------------------------------------------- buildings / plants (copies of the fbx props)
    static void Buildings(Transform parent, Transform props, int count)
    {
        var src = new List<Transform>();
        foreach (var n in new[] { "Building1", "Building2", "Building2.2", "Building3", "Building4" })
        {
            var t = SceneProps.Find(n); if (t) src.Add(t);
        }
        if (src.Count == 0) return;
        int placed = 0;
        for (int tries = 0; tries < 800 && placed < count; tries++)
        {
            var s = src[rng.Next(src.Count)];
            var p = RandomInDisc(Radius * 0.95f, 12f);
            var go = Object.Instantiate(s.gameObject, parent);
            go.name = s.name.Split(' ')[0] + " copy " + (placed + 1);
            go.SetActive(true);
            go.transform.rotation = Quaternion.Euler(0, rng.Next(4) * 90f + Rand(-6, 6), 0) * s.rotation;
            if (!PlaceOnGround(go, p, -0.15f, out var rect, 1.6f) || !Free(rect, 1.6f, 3f))
            { Object.DestroyImmediate(go); continue; }
            blocked.Add(rect);
            placed++;
        }
    }

    // pulls the fbx buildings toward the start node (keeps their order around it), onto the nearest free spot
    static void Tighten(Transform props, float k)
    {
        var list = new List<Transform>();
        foreach (var t in props.GetComponentsInChildren<Transform>())
            if (t.name.StartsWith("Building") && t.parent && t.parent.name == "Buildings" && t.parent.parent == props && t.GetComponentInChildren<Renderer>())
                list.Add(t);
        list.Sort((a, b) => Vector2.Distance(XZ(a.position), centre).CompareTo(Vector2.Distance(XZ(b.position), centre)));
        foreach (var t in list)
        {
            var rs = t.GetComponentsInChildren<Renderer>();
            var b = rs[0].bounds; foreach (var r in rs) b.Encapsulate(r.bounds);
            var old = Rect2(b, 0.8f);
            blocked.RemoveAll(r => Mathf.Approximately(r.x, old.x) && Mathf.Approximately(r.y, old.y) && Mathf.Approximately(r.width, old.width));
            var from = XZ(b.center);
            var target = centre + (from - centre) * k;
            bool done = false;
            for (float ring = 0; ring <= 14 && !done; ring += 1.5f)
                for (int a = 0; a < (ring == 0 ? 1 : 16) && !done; a++)
                {
                    float ang = a / 16f * Mathf.PI * 2f;
                    var cand = target + new Vector2(Mathf.Cos(ang), Mathf.Sin(ang)) * ring;
                    var saved = t.position;
                    PlaceOnGround(t.gameObject, cand, -0.15f, out var rect, 0f);
                    if (Free(rect, 1.4f, 3f)) { Undo.RecordObject(t, "Tighten town"); blocked.Add(rect); done = true; }
                    else t.position = saved;
                }
            if (!done) blocked.Add(old);
        }
    }

    static void Plants(Transform parent, Transform props, int count)
    {
        var src = new List<Transform>();
        foreach (var n in new[] { "Cac1", "Cac2", "Cac3", "Cas4", "Dead Bush", "Grass" }) { var t = SceneProps.Find(n); if (t) src.Add(t); }
        if (src.Count == 0) return;
        int placed = 0;
        for (int tries = 0; tries < 600 && placed < count; tries++)
        {
            var s = src[rng.Next(src.Count)];
            var go = Object.Instantiate(s.gameObject, parent); go.SetActive(true);
            go.name = s.name.Split(' ')[0] + " copy " + (placed + 1);
            go.transform.rotation = Quaternion.Euler(0, Rand(0, 360), 0) * s.rotation;
            float k = Rand(0.8f, 1.2f); go.transform.localScale = s.localScale * k;
            if (!PlaceOnGround(go, RandomInDisc(Radius * 1.1f, 6f), -0.1f, out var rect, 0.5f) || !Free(rect, 0.5f, 2.6f))
            { Object.DestroyImmediate(go); continue; }
            blocked.Add(rect); placed++;
        }
    }

    // ---------------------------------------------------------------- primitives
    class M { public Material wood, dark, crate, barrel, band, stone, hay, canvas, lantern, hat, hatDark; public Material[] shirt, skin; public Material pants; }

    static M Mats()
    {
        var m = new M();
        m.wood = Mat("Town_Wood", "8A5A33"); m.dark = Mat("Town_DarkWood", "4E2F1B");
        m.crate = Mat("Town_Crate", "B07A44"); m.barrel = Mat("Town_Barrel", "9A6234");
        m.band = Mat("Town_Band", "3A3A3F"); m.stone = Mat("Town_Stone", "A59E92");
        m.hay = Mat("Town_Hay", "D8B45A"); m.canvas = Mat("Town_Canvas", "E4D9BE");
        m.lantern = Mat("Town_Lantern", "FFD36B", true); m.hat = Mat("Town_Hat", "8B6B43");
        m.hatDark = Mat("Town_HatDark", "3B2A1E"); m.pants = Mat("Town_Pants", "35465E");
        string[] sh = { "C0392B", "2E6DA4", "4C8B4A", "D9A441", "7B4B94", "E8E1D0", "D8693A" };
        string[] sk = { "F0C09A", "C68E64", "8D5A3A", "E0A97F" };
        m.shirt = new Material[sh.Length]; for (int i = 0; i < sh.Length; i++) m.shirt[i] = Mat("Town_Shirt" + i, sh[i]);
        m.skin = new Material[sk.Length]; for (int i = 0; i < sk.Length; i++) m.skin[i] = Mat("Town_Skin" + i, sk[i]);
        return m;
    }

    static Material Mat(string name, string hex, bool glow = false)
    {
        var path = MatDir + "/" + name + ".mat";
        var mat = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (!mat) { mat = new Material(Shader.Find("Universal Render Pipeline/Lit")); AssetDatabase.CreateAsset(mat, path); }
        ColorUtility.TryParseHtmlString("#" + hex, out var c);
        mat.SetColor("_BaseColor", c); mat.color = c;
        mat.SetFloat("_Smoothness", 0.12f); mat.SetFloat("_Metallic", 0f);
        if (glow) { mat.EnableKeyword("_EMISSION"); mat.SetColor("_EmissionColor", c * 1.6f); }
        EditorUtility.SetDirty(mat);
        return mat;
    }

    static GameObject Prim(PrimitiveType t, Transform parent, string name, Vector3 localPos, Vector3 localScale, Material mat, Vector3? euler = null)
    {
        var g = GameObject.CreatePrimitive(t);
        Object.DestroyImmediate(g.GetComponent<Collider>());
        g.name = name; g.transform.SetParent(parent, false);
        g.transform.localPosition = localPos; g.transform.localScale = localScale;
        if (euler.HasValue) g.transform.localEulerAngles = euler.Value;
        g.GetComponent<Renderer>().sharedMaterial = mat;
        return g;
    }

    static Transform Spot(Transform parent, string name, Vector2 xz, float yaw)
    {
        var g = new GameObject(name); g.transform.SetParent(parent, false);
        g.transform.position = new Vector3(xz.x, Ground(xz), xz.y);
        g.transform.rotation = Quaternion.Euler(0, yaw, 0);
        return g.transform;
    }

    // ---------------------------------------------------------------- clutter next to buildings
    static void Clutter(Transform parent, M m)
    {
        var bs = new List<Rect>();
        var town = GameObject.Find(GroupName);
        foreach (var r in town.transform.parent.GetComponentsInChildren<Transform>())
            if (r.name.StartsWith("Building") && r.parent && (r.parent.name == "Buildings" || r.parent.name == "Buildings"))
                { var rr = r.GetComponentsInChildren<Renderer>(); if (rr.Length == 0) continue; var b = rr[0].bounds; foreach (var q in rr) b.Encapsulate(q.bounds); bs.Add(Rect2(b, 0)); }
        int n = 0;
        foreach (var b in bs)
        {
            int groups = rng.Next(1, 3);
            for (int g = 0; g < groups; g++)
            {
                // a point on the ring around the building
                float ang = Rand(0, 360) * Mathf.Deg2Rad;
                var dir = new Vector2(Mathf.Cos(ang), Mathf.Sin(ang));
                var p = b.center + Vector2.Scale(dir, b.size * 0.5f + new Vector2(1.7f, 1.7f)) * 1f;
                p = b.center + dir * (Mathf.Max(b.width, b.height) * 0.5f + 1.8f);
                if (!Free(new Rect(p - Vector2.one * 0.8f, Vector2.one * 1.6f), 0.2f, 2.2f)) continue;
                var t = Spot(parent, "Stack " + (++n), p, Rand(0, 360));
                int kind = rng.Next(4);
                if (kind == 0) Barrel(t, m, Vector3.zero);
                if (kind == 0) Barrel(t, m, new Vector3(1.0f, 0, 0.3f));
                if (kind == 0 && rng.Next(2) == 0) Barrel(t, m, new Vector3(0.5f, 0, -0.9f));
                if (kind == 1) { Crate(t, m, Vector3.zero, 1f); Crate(t, m, new Vector3(1.05f, 0, 0.1f), 0.8f); Crate(t, m, new Vector3(0.4f, 1.0f, 0.05f), 0.8f); }
                if (kind == 2) { Barrel(t, m, Vector3.zero); Crate(t, m, new Vector3(1.1f, 0, 0), 1f); }
                if (kind == 3) Hay(t, m);
                blocked.Add(new Rect(p - Vector2.one * 1.4f, Vector2.one * 2.8f));
            }
        }
    }

    static void Barrel(Transform t, M m, Vector3 lp)
    {
        var b = new GameObject("Barrel"); b.transform.SetParent(t, false); b.transform.localPosition = lp;
        Prim(PrimitiveType.Cylinder, b.transform, "Body", new Vector3(0, 0.6f, 0), new Vector3(0.95f, 0.6f, 0.95f), m.barrel);
        Prim(PrimitiveType.Cylinder, b.transform, "Band1", new Vector3(0, 0.35f, 0), new Vector3(1.0f, 0.04f, 1.0f), m.band);
        Prim(PrimitiveType.Cylinder, b.transform, "Band2", new Vector3(0, 0.85f, 0), new Vector3(1.0f, 0.04f, 1.0f), m.band);
    }

    static void Crate(Transform t, M m, Vector3 lp, float s)
    {
        var c = Prim(PrimitiveType.Cube, t, "Crate", lp + new Vector3(0, 0.45f * s, 0), Vector3.one * 0.9f * s, m.crate, new Vector3(0, Rand(-12, 12), 0));
        Prim(PrimitiveType.Cube, c.transform, "Slat", Vector3.zero, new Vector3(1.03f, 0.12f, 1.03f), m.dark);
    }

    static void Hay(Transform t, M m)
    {
        Prim(PrimitiveType.Cylinder, t, "Hay bale", new Vector3(0, 0.5f, 0), new Vector3(1.1f, 0.5f, 1.1f), m.hay, new Vector3(90, 0, 0));
        Prim(PrimitiveType.Cylinder, t, "Hay bale", new Vector3(1.2f, 0.5f, 0.2f), new Vector3(1.1f, 0.5f, 1.1f), m.hay, new Vector3(90, 0, 0));
    }

    // ---------------------------------------------------------------- hitching rails, well, wagons, lamp posts
    static void Furniture(Transform parent, M m, Board board)
    {
        // well in the open ground closest to the start node
        for (int i = 0; i < 200; i++)
        {
            var p = RandomInDisc(24f, 8f);
            if (!Free(new Rect(p - Vector2.one * 2.2f, Vector2.one * 4.4f), 0.5f, 3.4f)) continue;
            var w = Spot(parent, "Well", p, 0);
            Prim(PrimitiveType.Cylinder, w, "Ring", new Vector3(0, 0.55f, 0), new Vector3(2.2f, 0.55f, 2.2f), m.stone);
            Prim(PrimitiveType.Cylinder, w, "Water", new Vector3(0, 1.08f, 0), new Vector3(1.7f, 0.02f, 1.7f), Mat("Town_Water", "3F8FB5"));
            Prim(PrimitiveType.Cube, w, "Post L", new Vector3(-1.0f, 2.1f, 0), new Vector3(0.25f, 2.1f, 0.25f), m.dark);
            Prim(PrimitiveType.Cube, w, "Post R", new Vector3(1.0f, 2.1f, 0), new Vector3(0.25f, 2.1f, 0.25f), m.dark);
            Prim(PrimitiveType.Cube, w, "Beam", new Vector3(0, 3.2f, 0), new Vector3(2.5f, 0.2f, 0.3f), m.dark);
            Prim(PrimitiveType.Cube, w, "Roof A", new Vector3(0, 3.65f, -0.5f), new Vector3(3.0f, 0.12f, 1.5f), m.wood, new Vector3(-28, 0, 0));
            Prim(PrimitiveType.Cube, w, "Roof B", new Vector3(0, 3.65f, 0.5f), new Vector3(3.0f, 0.12f, 1.5f), m.wood, new Vector3(28, 0, 0));
            blocked.Add(new Rect(p - Vector2.one * 2.2f, Vector2.one * 4.4f));
            break;
        }
        // hitching rails with a trough
        int placed = 0;
        for (int i = 0; i < 400 && placed < 5; i++)
        {
            var p = RandomInDisc(Radius * 0.8f, 8f);
            float yaw = rng.Next(2) * 90f;
            var r = new Rect(p - new Vector2(2.6f, 2.6f), new Vector2(5.2f, 5.2f));
            if (!Free(r, 0.3f, 3.0f)) continue;
            var h = Spot(parent, "Hitching rail", p, yaw);
            Prim(PrimitiveType.Cube, h, "Post L", new Vector3(-2f, 0.7f, 0), new Vector3(0.22f, 1.4f, 0.22f), m.dark);
            Prim(PrimitiveType.Cube, h, "Post R", new Vector3(2f, 0.7f, 0), new Vector3(0.22f, 1.4f, 0.22f), m.dark);
            Prim(PrimitiveType.Cube, h, "Rail", new Vector3(0, 1.15f, 0), new Vector3(4.4f, 0.18f, 0.2f), m.wood);
            Prim(PrimitiveType.Cube, h, "Trough", new Vector3(0, 0.3f, 1.1f), new Vector3(2.2f, 0.6f, 0.7f), m.dark);
            Prim(PrimitiveType.Cube, h, "Trough water", new Vector3(0, 0.58f, 1.1f), new Vector3(1.9f, 0.05f, 0.45f), Mat("Town_Water", "3F8FB5"));
            blocked.Add(r); placed++;
        }
        // wagons
        placed = 0;
        for (int i = 0; i < 400 && placed < 3; i++)
        {
            var p = RandomInDisc(Radius * 0.85f, 10f);
            float yaw = Rand(0, 360);
            var r = new Rect(p - new Vector2(3.6f, 3.6f), new Vector2(7.2f, 7.2f));
            if (!Free(r, 0.3f, 3.6f)) continue;
            var w = Spot(parent, "Wagon", p, yaw);
            Prim(PrimitiveType.Cube, w, "Bed", new Vector3(0, 1.3f, 0), new Vector3(2.4f, 0.25f, 4.6f), m.wood);
            Prim(PrimitiveType.Cube, w, "Side L", new Vector3(-1.15f, 1.85f, 0), new Vector3(0.12f, 0.9f, 4.6f), m.dark);
            Prim(PrimitiveType.Cube, w, "Side R", new Vector3(1.15f, 1.85f, 0), new Vector3(0.12f, 0.9f, 4.6f), m.dark);
            Prim(PrimitiveType.Cube, w, "Front", new Vector3(0, 1.85f, 2.25f), new Vector3(2.4f, 0.9f, 0.12f), m.dark);
            for (int s = -1; s <= 1; s += 2) for (int z = -1; z <= 1; z += 2)
            {
                Prim(PrimitiveType.Cylinder, w, "Wheel", new Vector3(s * 1.35f, 1.0f, z * 1.5f), new Vector3(2.0f, 0.1f, 2.0f), m.dark, new Vector3(0, 0, 90));
                Prim(PrimitiveType.Cylinder, w, "Hub", new Vector3(s * 1.35f, 1.0f, z * 1.5f), new Vector3(0.45f, 0.14f, 0.45f), m.wood, new Vector3(0, 0, 90));
            }
            Prim(PrimitiveType.Cube, w, "Tongue", new Vector3(0, 1.0f, 3.6f), new Vector3(0.2f, 0.2f, 2.6f), m.dark);
            if (placed % 2 == 0) { Crate(w, m, new Vector3(0, 1.4f, -1.0f), 1.1f); Barrel(w, m, new Vector3(0, 1.4f, 0.9f)); }
            else Prim(PrimitiveType.Cylinder, w, "Cargo", new Vector3(0, 2.3f, 0), new Vector3(2.0f, 1.2f, 2.0f), m.canvas, new Vector3(90, 0, 0));
            blocked.Add(r); placed++;
        }
        // lamp posts: beside each node near the town centre, off the path
        foreach (var n in nodePts)
        {
            if (Vector2.Distance(n, centre) > Radius * 0.75f) continue;
            if (rng.Next(3) != 0) continue;
            float a = Rand(0, 360) * Mathf.Deg2Rad;
            var p = n + new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * 4.2f;
            if (!Free(new Rect(p - Vector2.one * 0.5f, Vector2.one), 0f, 2.2f)) continue;
            var l = Spot(parent, "Lamp post", p, 0);
            Prim(PrimitiveType.Cylinder, l, "Pole", new Vector3(0, 1.9f, 0), new Vector3(0.18f, 1.9f, 0.18f), m.dark);
            Prim(PrimitiveType.Cube, l, "Arm", new Vector3(0.35f, 3.6f, 0), new Vector3(0.8f, 0.1f, 0.1f), m.dark);
            Prim(PrimitiveType.Cube, l, "Lantern", new Vector3(0.7f, 3.35f, 0), new Vector3(0.38f, 0.5f, 0.38f), m.lantern);
            Prim(PrimitiveType.Cube, l, "Cap", new Vector3(0.7f, 3.68f, 0), new Vector3(0.5f, 0.1f, 0.5f), m.dark);
            blocked.Add(new Rect(p - Vector2.one * 0.5f, Vector2.one));
        }
    }

    // ---------------------------------------------------------------- villagers
    static void People(Transform parent, M m, int count)
    {
        int placed = 0;
        for (int tries = 0; tries < 900 && placed < count; tries++)
        {
            var p = RandomInDisc(Radius * 0.85f, 6f);
            if (!Free(new Rect(p - Vector2.one * 1.0f, Vector2.one * 2.0f), 0f, 2.4f)) continue;
            Villager(parent, m, p, placed);
            blocked.Add(new Rect(p - Vector2.one * 0.9f, Vector2.one * 1.8f));
            placed++;
            // a chatting partner
            if (placed < count && rng.Next(2) == 0)
            {
                var q = p + new Vector2(Rand(-1, 1), Rand(-1, 1)).normalized * 1.6f;
                if (Free(new Rect(q - Vector2.one * 1.0f, Vector2.one * 2.0f), 0f, 2.4f))
                {
                    var v2 = Villager(parent, m, q, placed);
                    v2.rotation = Quaternion.LookRotation(new Vector3(p.x - q.x, 0, p.y - q.y));
                    parent.GetChild(parent.childCount - 2).rotation = Quaternion.LookRotation(new Vector3(q.x - p.x, 0, q.y - p.y));
                    blocked.Add(new Rect(q - Vector2.one * 0.9f, Vector2.one * 1.8f));
                    placed++;
                }
            }
        }
    }

    static Transform Villager(Transform parent, M m, Vector2 p, int i)
    {
        var v = Spot(parent, "Villager " + (i + 1), p, Rand(0, 360));
        v.localScale = Vector3.one * 2.1f * Rand(0.92f, 1.08f);
        var shirt = m.shirt[rng.Next(m.shirt.Length)];
        var skin = m.skin[rng.Next(m.skin.Length)];
        bool darkHat = rng.Next(2) == 0;
        Prim(PrimitiveType.Cylinder, v, "Legs", new Vector3(0, 0.45f, 0), new Vector3(0.42f, 0.45f, 0.42f), m.pants);
        Prim(PrimitiveType.Capsule, v, "Body", new Vector3(0, 1.15f, 0), new Vector3(0.55f, 0.42f, 0.4f), shirt);
        Prim(PrimitiveType.Sphere, v, "Head", new Vector3(0, 1.72f, 0), Vector3.one * 0.36f, skin);
        Prim(PrimitiveType.Cylinder, v, "Hat brim", new Vector3(0, 1.88f, 0), new Vector3(0.68f, 0.015f, 0.68f), darkHat ? m.hatDark : m.hat);
        Prim(PrimitiveType.Cylinder, v, "Hat crown", new Vector3(0, 2.0f, 0), new Vector3(0.36f, 0.12f, 0.36f), darkHat ? m.hatDark : m.hat);
        // arms
        Prim(PrimitiveType.Capsule, v, "Arm L", new Vector3(-0.36f, 1.15f, 0), new Vector3(0.14f, 0.32f, 0.14f), shirt, new Vector3(0, 0, 8));
        Prim(PrimitiveType.Capsule, v, "Arm R", new Vector3(0.36f, 1.15f, 0), new Vector3(0.14f, 0.32f, 0.14f), shirt, new Vector3(0, 0, -8));
        return v;
    }

    // ---------------------------------------------------------------- helpers
    static bool InFolder(Transform t, Transform root, string folder)
    {
        while (t && t != root) { if (t.parent == root && t.name == folder) return true; t = t.parent; }
        return false;
    }

    static Transform Folder(GameObject root, string name)
    {
        var g = new GameObject(name); g.transform.SetParent(root.transform, false); return g.transform;
    }

    static Vector2 XZ(Vector3 v) { return new Vector2(v.x, v.z); }
    static float Rand(float a, float b) { return a + (float)rng.NextDouble() * (b - a); }

    static Rect Rect2(Bounds b, float grow)
    {
        return new Rect(b.min.x - grow, b.min.z - grow, b.size.x + grow * 2f, b.size.z + grow * 2f);
    }

    static float Ground(Vector2 xz)
    {
        var p = new Vector3(xz.x, 0, xz.y);
        return terrain.SampleHeight(p) + terrain.transform.position.y;
    }

    // random point in the town disc, at least minR from the start node
    static Vector2 RandomInDisc(float r, float minR)
    {
        for (int i = 0; i < 50; i++)
        {
            var v = new Vector2(Rand(-r, r), Rand(-r, r));
            if (v.magnitude <= r && v.magnitude >= minR) return centre + v;
        }
        return centre + Vector2.right * minR;
    }

    // true when the rect (grown by `grow`) overlaps no prop, and no path/node is within pathClear of it
    static bool Free(Rect r, float grow, float pathClear)
    {
        var g = new Rect(r.xMin - grow, r.yMin - grow, r.width + grow * 2f, r.height + grow * 2f);
        foreach (var b in blocked) if (b.Overlaps(g)) return false;
        var pc = new Rect(g.xMin - pathClear, g.yMin - pathClear, g.width + pathClear * 2f, g.height + pathClear * 2f);
        foreach (var q in pathPts) if (pc.Contains(q)) return false;
        var nc = new Rect(g.xMin - NodeClear, g.yMin - NodeClear, g.width + NodeClear * 2f, g.height + NodeClear * 2f);
        foreach (var q in nodePts) if (nc.Contains(q)) return false;
        if (Ground(g.center) < 3.9f) return false; // sea bed / beach
        return true;
    }

    // moves `go` so its bounds centre is at xz and its lowest point sits `sink` below the ground
    static bool PlaceOnGround(GameObject go, Vector2 xz, float sink, out Rect rect, float grow)
    {
        rect = default;
        var rs = go.GetComponentsInChildren<Renderer>();
        if (rs.Length == 0) return false;
        var b = rs[0].bounds; foreach (var r in rs) b.Encapsulate(r.bounds);
        var delta = new Vector3(xz.x - b.center.x, Ground(xz) - b.min.y + sink, xz.y - b.center.z);
        go.transform.position += delta;
        b = rs[0].bounds; foreach (var r in rs) b.Encapsulate(r.bounds);
        rect = Rect2(b, 0f);
        return true;
    }
}
