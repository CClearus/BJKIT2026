using System.Collections.Generic;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using Math = System.Math;
using BJKIT.BoardGame;

// Tunnel mouths where the user's hand-laid railway ("Rail") meets rock, so the line seems to run on past the board.
// A low rock mound (generated, mesa stone) with a square bore, a timbered portal, soot from the engines above the
// opening, timber sets inside fading into the dark, and a "telltale" before it (a bar of hanging cords that warned
// brakemen riding on the car roofs that a tunnel was coming). Decoration only, no board link.
// Tools -> Board -> Build Rail Tunnels / Remove Rail Tunnels. Change the numbers in `Sites` and build again.
public static class RailTunnelBuilder
{
    const string RootName = "Rail Tunnels";
    // the black sphere the user had put at the cliff end as a stand-in; hidden while the tunnels exist
    const string StandIn = "World/Props/Big Cave (n06)/Mouth (1)";
    const string Dir = "Assets/Board/Tunnel";

    class Site
    {
        public string name;
        public Vector2 railEnd, railFrom;   // last rail piece's far end and where it comes from (world x, z)
        public float mouth;                 // portal distance along the track from railEnd (negative = before the end)
        public float maxDepth = 8f;         // bore depth behind the portal (black back wall), less where other rock cuts in
        public float depth;                 // what Build found
        public float telltale = 9f;         // telltale this far in front of the portal (0 = none)
        public float halfW = 8f, height = 10.5f;   // mound size
    }

    static readonly Site[] Sites =
    {
        // back cliff behind the hardware shop: the rails already run on into the rock, the cliff foot is ~17 m before the end
        new Site { name = "Tunnel (cliff)", railEnd = new Vector2(120.9f, -85.2f), railFrom = new Vector2(114.3f, -69.3f), mouth = -19f, height = 11.5f },
        // front mesa (Hill2): its foot is ~1 m past the rail end, so the mound stands in front and the rails end at the back wall
        new Site { name = "Tunnel (mesa)", railEnd = new Vector2(57.7f, 84.4f), railFrom = new Vector2(60.5f, 67.7f), mouth = -5.5f, maxDepth = 5.5f, telltale = 0f, height = 9.2f },
    };

    // opening (the locomotive is 5.7 m wide, 4.7 m over the sand)
    const float HalfOpen = 4f, OpenH = 6.3f;
    const float MoundBack = 6f;   // mound length past the bore

    static Material stone, hole, timber, plank, plank2, rope, soot;

    [MenuItem("Tools/Board/Build Rail Tunnels")]
    public static void Build()
    {
        Remove(false);
        Materials();
        var props = GameObject.Find("World/Props");
        var root = new GameObject(RootName);
        if (props) root.transform.SetParent(props.transform, false);
        var report = "";
        foreach (var s in Sites) report += BuildOne(root.transform, s);
        var standIn = GameObject.Find(StandIn);
        if (standIn) standIn.SetActive(false);
        EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());
        Debug.Log("[Rail tunnels] built\n" + report);
    }

    [MenuItem("Tools/Board/Remove Rail Tunnels")]
    public static void RemoveMenu() { Remove(true); }

    static void Remove(bool showStandIn)
    {
        var old = GameObject.Find(RootName);
        if (old) Object.DestroyImmediate(old);
        if (showStandIn)
        {
            // GameObject.Find skips inactive objects: walk down from the cave
            var cave = GameObject.Find("World/Props/Big Cave (n06)");
            var t = cave ? cave.transform.Find("Mouth (1)") : null;
            if (t) t.gameObject.SetActive(true);
        }
        EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());
    }

    static string BuildOne(Transform parent, Site s)
    {
        var terr = Terrain.activeTerrain;
        var f2 = (s.railEnd - s.railFrom).normalized;
        var f = new Vector3(f2.x, 0, f2.y);
        var p = new Vector3(s.railEnd.x, 0, s.railEnd.y) + f * s.mouth;
        p.y = Ground(terr, p);

        var site = new GameObject(s.name).transform;
        site.SetParent(parent, false);
        site.position = p;
        site.rotation = Quaternion.LookRotation(f, Vector3.up);   // local +z = into the rock, +x = right

        s.depth = Math.Max(1.2f, Math.Min(s.maxDepth, RockAhead(site, s.maxDepth) - 0.3f));   // stop the bore where other rock cuts into it
        Mound(site, s, terr);
        Bore(site, s);
        Portal(site, s);
        if (s.telltale > 0f) Telltale(site, -s.telltale);
        return s.name + ": portal at " + p.ToString("F1") + ", bore " + s.depth.ToString("F1") + " m" + Clearance(site, s) + "\n";
    }

    // nearest scene rock inside the opening, looking into the bore (temporary colliders on everything near, backfaces too)
    static float RockAhead(Transform site, float max)
    {
        var added = new List<MeshCollider>();
        var reach = new Bounds(site.TransformPoint(new Vector3(0, OpenH * 0.5f, max * 0.5f)), Vector3.one * (max + 12f));
        foreach (var mf in Object.FindObjectsByType<MeshFilter>(FindObjectsInactive.Exclude))
        {
            var rend = mf.GetComponent<MeshRenderer>();
            if (!rend || !mf.sharedMesh || mf.GetComponent<Collider>() || !rend.bounds.Intersects(reach)) continue;
            if (mf.transform.IsChildOf(site.parent) || mf.GetComponentInParent<BoardNode>()) continue;
            string top = mf.transform.root.name;
            if (top == "Rail" || top.StartsWith("+TRAIN") || mf.name.StartsWith("Rail")) continue;
            added.Add(mf.gameObject.AddComponent<MeshCollider>());
        }
        Physics.SyncTransforms();
        bool back = Physics.queriesHitBackfaces; Physics.queriesHitBackfaces = true;
        float best = max + 1f;
        for (float x = -HalfOpen + 0.5f; x <= HalfOpen - 0.4f; x += (HalfOpen - 0.5f))
            for (float y = 0.8f; y < OpenH; y += 1.8f)
            {
                RaycastHit hit;
                var o = site.TransformPoint(new Vector3(x, y, -0.5f));
                if (Physics.Raycast(o, site.forward, out hit, max + 1.5f)) best = Mathf.Min(best, hit.distance - 0.5f);
            }
        Physics.queriesHitBackfaces = back;
        foreach (var c in added) Object.DestroyImmediate(c);
        return best;
    }

    static float Ground(Terrain t, Vector3 w) => t ? t.SampleHeight(w) + t.transform.position.y : 4f;

    // ---------- rock mound: front wall with the opening, a rounded top running back into the hill, a skirt at the back
    static void Mound(Transform site, Site s, Terrain terr)
    {
        float L = s.depth + MoundBack;
        var xs = new List<float>();
        float MoundHalfW = s.halfW, MoundH = s.height;
        for (float x = -MoundHalfW; x <= MoundHalfW + 0.01f; x += 1.2f) xs.Add(x);
        foreach (var e in new[] { -HalfOpen - 0.3f, HalfOpen + 0.3f }) if (!xs.Contains(e)) xs.Add(e);
        xs.Sort();
        var zs = new List<float>();
        for (float z = 0; z < L - 0.01f; z += 1.6f) zs.Add(z);
        zs.Add(L);

        // ground under a local point, in local height
        System.Func<float, float, float> ground = (x, z) =>
            Ground(terr, site.TransformPoint(new Vector3(x, 0, z))) - site.position.y;

        // top grid
        var top = new Vector3[xs.Count, zs.Count];
        for (int i = 0; i < xs.Count; i++)
            for (int k = 0; k < zs.Count; k++)
            {
                float x = xs[i], z = zs[k], u = Mathf.Abs(x) / MoundHalfW;
                float bump = Mathf.Pow(Mathf.Max(0f, Mathf.Cos(u * Mathf.PI * 0.5f)), 0.35f);
                float rise = 0.85f + 0.25f * z / L;                       // a little higher toward the hill
                bool edge = i == 0 || i == xs.Count - 1;
                float h = edge ? 0f : MoundH * bump * rise + (Hash(i, k, 1) - 0.5f) * 1.4f;
                float jx = edge ? 0f : (Hash(i, k, 2) - 0.5f) * 0.6f;
                if (k > 0) x *= 1f - 0.35f * (z / L) * (z / L);            // rounder outline seen from above
                float jz = k == 0 ? Hash(i, k, 3) * 0.35f : (Hash(i, k, 3) - 0.5f) * 0.8f;   // the front leans back only
                top[i, k] = new Vector3(x + jx, ground(x, z) + h - (edge ? 0.4f : 0f), z + jz);
            }

        var v = new List<Vector3>(); var tr = new List<int>();
        for (int i = 0; i + 1 < xs.Count; i++)
            for (int k = 0; k + 1 < zs.Count; k++)
                Quad(v, tr, top[i, k], top[i + 1, k], top[i + 1, k + 1], top[i, k + 1], Vector3.up);
        // front wall: each column from its bottom (sand, or the top of the opening) up to the grid's front row
        for (int i = 0; i + 1 < xs.Count; i++)
        {
            float xm = (xs[i] + xs[i + 1]) * 0.5f;
            bool overOpening = Mathf.Abs(xm) < HalfOpen + 0.3f;
            var a = top[i, 0]; var b = top[i + 1, 0];
            float ya = overOpening ? OpenH + 0.2f : ground(xs[i], 0) - 0.4f;
            float yb = overOpening ? OpenH + 0.2f : ground(xs[i + 1], 0) - 0.4f;
            Quad(v, tr, new Vector3(xs[i], ya, 0.15f), new Vector3(xs[i + 1], yb, 0.15f), b, a, Vector3.back);
        }
        // the opening's sides close against the bore walls
        // back skirt
        int kl = zs.Count - 1;
        for (int i = 0; i + 1 < xs.Count; i++)
        {
            var a = top[i, kl]; var b = top[i + 1, kl];
            Quad(v, tr, a, b, new Vector3(b.x, ground(b.x, L) - 0.4f, b.z), new Vector3(a.x, ground(a.x, L) - 0.4f, a.z), Vector3.forward);
        }
        var go = MeshObject(site, "Rock", v, tr, stone, true);
        go.transform.localPosition = Vector3.zero;
    }

    // ---------- bore: dark walls seen from inside, timber sets fading away
    static void Bore(Transform site, Site s)
    {
        float d = s.depth, w = HalfOpen + 0.3f, y0 = -0.6f, y1 = OpenH + 0.4f;
        var v = new List<Vector3>(); var tr = new List<int>();
        Quad(v, tr, new Vector3(-w, y0, 0), new Vector3(-w, y0, d), new Vector3(-w, y1, d), new Vector3(-w, y1, 0), Vector3.right);   // left wall faces in
        Quad(v, tr, new Vector3(w, y0, 0), new Vector3(w, y1, 0), new Vector3(w, y1, d), new Vector3(w, y0, d), Vector3.left);
        Quad(v, tr, new Vector3(-w, y1, 0), new Vector3(-w, y1, d), new Vector3(w, y1, d), new Vector3(w, y1, 0), Vector3.down);    // ceiling
        Quad(v, tr, new Vector3(-w, y0, d), new Vector3(w, y0, d), new Vector3(w, y1, d), new Vector3(-w, y1, d), Vector3.back);    // back
        MeshObject(site, "Bore", v, tr, hole, false);

        // timber sets: post, post, cap every 1.8 m, darker the deeper they are
        int n = 0;
        for (float z = 1.4f; z < d - 0.6f; z += 1.8f, n++)
        {
            var m = n == 0 ? timber : n == 1 ? plank2 : hole;
            Box(site, "Set", new Vector3(-HalfOpen + 0.05f, OpenH * 0.5f - 0.3f, z), new Vector3(0.45f, OpenH + 0.6f, 0.45f), m);
            Box(site, "Set", new Vector3(HalfOpen - 0.05f, OpenH * 0.5f - 0.3f, z), new Vector3(0.45f, OpenH + 0.6f, 0.45f), m);
            Box(site, "Set", new Vector3(0, OpenH - 0.1f, z), new Vector3(HalfOpen * 2 + 0.4f, 0.45f, 0.5f), m);
        }
    }

    // ---------- portal: two heavy posts, a doubled cap, planked face above, soot over it
    static void Portal(Transform site, Site s)
    {
        float px = HalfOpen + 0.2f;
        Box(site, "Post L", new Vector3(-px, OpenH * 0.5f - 0.2f, -0.1f), new Vector3(0.8f, OpenH + 0.8f, 0.8f), timber, -1.5f);
        Box(site, "Post R", new Vector3(px, OpenH * 0.5f - 0.2f, -0.1f), new Vector3(0.8f, OpenH + 0.8f, 0.8f), timber, 1.5f);
        Box(site, "Cap", new Vector3(0, OpenH + 0.35f, -0.2f), new Vector3(px * 2 + 2.4f, 0.75f, 1f), timber);
        Box(site, "Cap 2", new Vector3(0.3f, OpenH + 1.0f, -0.15f), new Vector3(px * 2 + 1.2f, 0.55f, 0.8f), plank2);
        float y = OpenH + 1.55f;
        for (int i = 0; i < 4; i++, y += 0.5f)
        {
            float len = px * 2 + 0.8f + (Hash(i, 7, 4) - 0.5f) * 1.2f;
            Box(site, "Board", new Vector3((Hash(i, 7, 5) - 0.5f) * 0.6f, y, -0.1f), new Vector3(len, 0.46f, 0.14f), i % 2 == 0 ? plank : plank2, (Hash(i, 7, 6) - 0.5f) * 2f);
        }
        // soot: the engines' smoke rolled out of the bore and up the face
        var q = GameObject.CreatePrimitive(PrimitiveType.Quad);
        Object.DestroyImmediate(q.GetComponent<Collider>());
        q.name = "Soot";
        q.transform.SetParent(site, false);
        float sb = OpenH - 0.8f, st = s.height - 0.8f;   // from the cap's underside to below the mound's top
        q.transform.localPosition = new Vector3(0, (sb + st) * 0.5f, -0.35f);
        q.transform.localScale = new Vector3(HalfOpen * 2 + 3.5f, st - sb, 1);
        var r = q.GetComponent<MeshRenderer>();
        r.sharedMaterial = soot;
        r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
    }

    // ---------- telltale: two poles, a bar over the track, cords hanging down to just above the train
    static void Telltale(Transform site, float z)
    {
        float px = HalfOpen + 1.8f, barY = OpenH + 1.2f;
        Box(site, "Telltale pole", new Vector3(-px, barY * 0.5f - 0.3f, z), new Vector3(0.3f, barY + 0.9f, 0.3f), timber);
        Box(site, "Telltale pole", new Vector3(px, barY * 0.5f - 0.3f, z), new Vector3(0.3f, barY + 0.9f, 0.3f), timber);
        Box(site, "Telltale bar", new Vector3(0, barY, z), new Vector3(px * 2 + 0.6f, 0.22f, 0.22f), plank2);
        for (float x = -2.6f; x <= 2.61f; x += 0.4f)
            Box(site, "Cord", new Vector3(x, barY - 0.85f, z), new Vector3(0.07f, 1.6f + (Hash((int)(x * 10), 9, 1) - 0.5f) * 0.3f, 0.07f), rope);
    }

    // ---------- helpers
    static string Clearance(Transform site, Site s)
    {
        float best = 999; string who = "";
        var nodes = Object.FindObjectsByType<BoardNode>(FindObjectsInactive.Exclude);
        // footprint: the mound outline + the telltale poles
        var pts = new List<Vector3>();
        for (float x = -s.halfW; x <= s.halfW; x += 1.5f) { pts.Add(site.TransformPoint(new Vector3(x, 0, 0))); pts.Add(site.TransformPoint(new Vector3(x, 0, s.depth + MoundBack))); }
        if (s.telltale > 0) { pts.Add(site.TransformPoint(new Vector3(-HalfOpen - 1.8f, 0, -s.telltale))); pts.Add(site.TransformPoint(new Vector3(HalfOpen + 1.8f, 0, -s.telltale))); }
        foreach (var n in nodes)
        {
            foreach (var p in pts)
            {
                float d = Flat(p - n.transform.position);
                if (d < best) { best = d; who = n.id; }
                foreach (var l in n.links)
                {
                    if (!l) continue;
                    float dl = SegDist(p, n.transform.position, l.transform.position);
                    if (dl < best) { best = dl; who = n.id + "-" + l.id; }
                }
            }
        }
        var msg = ", nearest board space/path " + who + " at " + best.ToString("F1") + " m";
        if (best < 3f) Debug.LogWarning("[Rail tunnels] " + s.name + " is close to the board" + msg);
        return msg;
    }

    static float Flat(Vector3 d) { d.y = 0; return d.magnitude; }
    static float SegDist(Vector3 p, Vector3 a, Vector3 b)
    {
        p.y = a.y = b.y = 0;
        var ab = b - a; float t = Mathf.Clamp01(Vector3.Dot(p - a, ab) / Mathf.Max(1e-4f, ab.sqrMagnitude));
        return (a + ab * t - p).magnitude;
    }

    static float Hash(int a, int b, int c)
    {
        uint h = (uint)(a * 73856093) ^ (uint)(b * 19349663) ^ (uint)(c * 83492791);
        h ^= h >> 13; h *= 0x5bd1e995; h ^= h >> 15;
        return (h & 0xffff) / 65535f;
    }

    // a quad as two triangles, turned so its face points along `outward`; flat shaded (own vertices)
    static void Quad(List<Vector3> v, List<int> t, Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 outward)
    {
        foreach (var tri in new[] { new[] { a, b, c }, new[] { a, c, d } })
        {
            var n = Vector3.Cross(tri[1] - tri[0], tri[2] - tri[0]);
            if (n.sqrMagnitude < 1e-8f) continue;
            int i = v.Count;
            v.Add(tri[0]);
            if (Vector3.Dot(n, outward) >= 0) { v.Add(tri[1]); v.Add(tri[2]); }   // Unity: Cross(b-a, c-a) points out of the front face
            else { v.Add(tri[2]); v.Add(tri[1]); }
            t.Add(i); t.Add(i + 1); t.Add(i + 2);
        }
    }

    static GameObject MeshObject(Transform site, string name, List<Vector3> v, List<int> t, Material m, bool shadows)
    {
        var mesh = new Mesh { name = site.name + " " + name };
        mesh.SetVertices(v); mesh.SetTriangles(t, 0);
        var uv = new Vector2[v.Count];
        for (int i = 0; i < v.Count; i++) uv[i] = new Vector2(v[i].x + v[i].z, v[i].y) * 0.1f;
        mesh.uv = uv;
        mesh.RecalculateNormals(); mesh.RecalculateBounds();
        string path = Dir + "/" + site.name.Replace("(", "").Replace(")", "").Replace(" ", "_") + "_" + name + ".asset";
        var old = AssetDatabase.LoadAssetAtPath<Mesh>(path);
        if (old) { old.Clear(); EditorUtility.CopySerialized(mesh, old); mesh = old; }
        else AssetDatabase.CreateAsset(mesh, path);
        var go = new GameObject(name);
        go.transform.SetParent(site, false);
        go.AddComponent<MeshFilter>().sharedMesh = mesh;
        var r = go.AddComponent<MeshRenderer>();
        r.sharedMaterial = m;
        r.shadowCastingMode = shadows ? UnityEngine.Rendering.ShadowCastingMode.On : UnityEngine.Rendering.ShadowCastingMode.Off;
        return go;
    }

    static void Box(Transform site, string name, Vector3 pos, Vector3 size, Material m, float roll = 0f)
    {
        var b = GameObject.CreatePrimitive(PrimitiveType.Cube);
        Object.DestroyImmediate(b.GetComponent<Collider>());
        b.name = name;
        b.transform.SetParent(site, false);
        b.transform.localPosition = pos;
        b.transform.localRotation = Quaternion.Euler(0, 0, roll);
        b.transform.localScale = size;
        b.GetComponent<MeshRenderer>().sharedMaterial = m;
    }

    static void Materials()
    {
        if (!AssetDatabase.IsValidFolder(Dir)) AssetDatabase.CreateFolder("Assets/Board", "Tunnel");
        stone = AssetDatabase.LoadAssetAtPath<Material>("Assets/didy/Sand Stone.mat");
        hole = AssetDatabase.LoadAssetAtPath<Material>("Assets/Board/Mountain/Mine_Hole.mat");
        timber = AssetDatabase.LoadAssetAtPath<Material>("Assets/Board/Mountain/Mine_Timber.mat");
        plank = AssetDatabase.LoadAssetAtPath<Material>("Assets/Board/Mountain/Mine_Plank.mat");
        plank2 = AssetDatabase.LoadAssetAtPath<Material>("Assets/Board/Mountain/Mine_Plank2.mat");
        rope = HardwareShopBuilder.Colour("Tunnel_Rope", new Color(0.30f, 0.24f, 0.17f), 0f);
        soot = SootMaterial();
    }

    // soft black stain: darkest just over the opening's middle, fading up and to the sides
    static Material SootMaterial()
    {
        string texPath = Dir + "/Soot.asset", matPath = Dir + "/Tunnel_Soot.mat";
        var tex = AssetDatabase.LoadAssetAtPath<Texture2D>(texPath);
        if (!tex)
        {
            tex = new Texture2D(64, 64, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, name = "Soot" };
            for (int y = 0; y < 64; y++)
                for (int x = 0; x < 64; x++)
                {
                    float u = (x - 31.5f) / 32f, v = y / 63f;
                    float width = 0.55f + 0.45f * v;                          // the smoke spreads as it rises
                    float a = Mathf.Clamp01(1f - Mathf.Abs(u) / width);
                    a = a * a * (1f - v) * (1f - v) * 0.85f;
                    a *= 0.8f + 0.2f * Mathf.PerlinNoise(x * 0.25f, y * 0.12f);
                    tex.SetPixel(x, y, new Color(0.05f, 0.04f, 0.035f, a));
                }
            tex.Apply();
            AssetDatabase.CreateAsset(tex, texPath);
        }
        var m = AssetDatabase.LoadAssetAtPath<Material>(matPath);
        if (!m) { m = new Material(Shader.Find("Universal Render Pipeline/Unlit")); AssetDatabase.CreateAsset(m, matPath); }
        m.SetTexture("_BaseMap", tex);
        m.SetColor("_BaseColor", Color.white);
        m.SetFloat("_Surface", 1f); m.SetFloat("_Blend", 0f);
        m.SetFloat("_SrcBlend", (float)UnityEngine.Rendering.BlendMode.SrcAlpha);
        m.SetFloat("_DstBlend", (float)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
        m.SetFloat("_ZWrite", 0f);
        m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
        m.renderQueue = (int)UnityEngine.Rendering.RenderQueue.Transparent;
        EditorUtility.SetDirty(m);
        return m;
    }
}
