using System.Collections.Generic;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using BJKIT.BoardGame;

// A sternwheel paddle steamer run aground in the shallows next to the special n37, with iron treasure cages full of
// gold spilling from a hole in its side onto the beach. Models were made in Blender (MCP script, collections
// "Steamer" and "Cargo"): Assets/Board/Wreck/Steamer.fbx and Cargo.fbx. Imported axes: bow = local -X,
// sternwheel = +X, hole = +Z side. Tools > Board > Build Wreck (rebuilds) / Remove Wreck.
public static class WreckBuilder
{
    const string NodeId = "n37";
    const string RootName = "Wreck (n37)";
    const string Folder = "Assets/Board/Wreck";
    // ship centre relative to the node (world metres), heading and list. Shore here runs along (0.71, 0, 0.71), land to +X/-Z.
    static readonly Vector3 Offset = new Vector3(-15f, 0f, 15f);   // open shallows in front of n37, clear of the cliff overhang
    const float Yaw = 20f;           // side-on to the board camera, hole side (+Z) toward it, stern on the sand
    const float ListDeg = 12f;       // leans toward the camera, so the deck shows
    const float BowUp = 3f;          // stern (+X) up on the sandbar
    const float SeaLevel = 3.75f;    // the ocean surface (OceanBuilder)
    const float Draft = 1.2f;        // hull sits this deep below the sea surface
    const float ShipScale = 1.05f;

    [MenuItem("Tools/Board/Build Wreck")]
    public static void Build()
    {
        Remove();
        BoardNode node = null;
        var nodes = Object.FindObjectsByType<BoardNode>(FindObjectsSortMode.None);
        foreach (var n in nodes) if (n.id == NodeId) node = n;
        if (!node) { Debug.LogWarning("[Wreck] node " + NodeId + " not found"); return; }
        var terrain = Terrain.activeTerrain;
        System.Func<Vector3, float> H = p => terrain ? terrain.SampleHeight(p) + terrain.transform.position.y : 0f;

        var ship = AssetDatabase.LoadAssetAtPath<GameObject>(Folder + "/Steamer.fbx");
        var cargo = AssetDatabase.LoadAssetAtPath<GameObject>(Folder + "/Cargo.fbx");
        if (!ship || !cargo) { Debug.LogWarning("[Wreck] missing Steamer.fbx / Cargo.fbx in " + Folder); return; }

        var parent = GameObject.Find("Props");
        var root = new GameObject(RootName).transform;
        if (parent) root.SetParent(parent.transform, true);
        var centre = node.transform.position + Offset;
        root.position = new Vector3(centre.x, SeaLevel - Draft, centre.z);
        root.rotation = Quaternion.Euler(0f, Yaw, 0f);

        var s = Spawn(ship, root, "Steamer");
        s.localRotation = Quaternion.Euler(ListDeg, 0f, BowUp);
        s.localScale = Vector3.one * ShipScale;

        // cage and coin heap shapes from Cargo.fbx
        var tmp = Object.Instantiate(cargo);
        var cage = new GameObject("cage shapes");
        var heap = new GameObject("heap shapes");
        var parts = new List<Transform>();
        foreach (Transform c in tmp.transform) parts.Add(c);
        foreach (var c in parts)
        {
            bool isHeap = c.name.StartsWith("CoinHeap");
            c.SetParent(isHeap ? heap.transform : cage.transform, false);
            c.localPosition = Vector3.zero;   // each part was modelled around its own origin (the heap sat 3 m aside)
        }
        Object.DestroyImmediate(tmp);
        Remap(cage); Remap(heap);

        // spill from the hole (local +Z side, a bit aft of mid) up the beach
        var hole = root.TransformPoint(new Vector3(1.5f, 0f, 3.2f) * ShipScale);
        var inland = root.TransformDirection(Vector3.forward); inland.y = 0f; inland.Normalize();
        var along = Vector3.Cross(Vector3.up, inland);
        // (distance up the beach, sideways, yaw, tilt, kind: 0 cage, 1 tipped cage, 2 coin heap)
        var spots = new[] {
            new Vector4(1.8f, 0.6f, 20f, 0), new Vector4(3.8f, -1.6f, -35f, 0), new Vector4(5.2f, 1.9f, 60f, 1),
            new Vector4(6.8f, -0.4f, 10f, 0), new Vector4(4.6f, 0.4f, 0f, 2), new Vector4(8.2f, 1.4f, 0f, 2), new Vector4(2.8f, 2.6f, 0f, 2) };
        var spill = new GameObject("Treasure").transform; spill.SetParent(root, true);
        for (int i = 0; i < spots.Length; i++)
        {
            var p = hole + inland * spots[i].x + along * spots[i].y;
            if (Near(nodes, p, 4.5f) || NearLink(nodes, p, 3f)) { Debug.LogWarning("[Wreck] skipped a cargo spot too close to the board"); continue; }
            var src = (int)spots[i].w == 2 ? heap : cage;
            var g = Object.Instantiate(src, spill).transform;
            g.name = (int)spots[i].w == 2 ? "Coin heap" : "Treasure cage";
            // an upright cage over open water floats (user's wish): it rides the same swell as the harbour boats
            bool afloat = (int)spots[i].w == 0 && H(p) < SeaLevel - 0.2f;
            p.y = afloat ? SeaLevel - 0.35f : Mathf.Max(H(p) - 0.05f, SeaLevel - ((int)spots[i].w == 2 ? 0.12f : 0.55f));   // on the sandbar: never sunk out of sight
            g.position = p;
            g.localScale = Vector3.one * 1.4f;   // readable from the board camera
            g.rotation = Quaternion.Euler((int)spots[i].w == 1 ? 75f : 0f, spots[i].z, (int)spots[i].w == 1 ? 0f : 3f) ;
            if (afloat)
            {
                var f = g.gameObject.AddComponent<BoatFloat>();
                f.length = 2f; f.beam = 2f; f.lag = 0.3f; f.mooringSway = 14f; f.surge = 0.5f; f.seed = i * 3.7f;
            }
        }
        Object.DestroyImmediate(cage); Object.DestroyImmediate(heap);

        EditorSceneManager.MarkSceneDirty(root.gameObject.scene);
        Debug.Log("[Wreck] built at " + root.position);
    }

    [MenuItem("Tools/Board/Remove Wreck")]
    public static void Remove()
    {
        var old = GameObject.Find(RootName);
        if (old) { Object.DestroyImmediate(old); EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene()); }
    }

    static Transform Spawn(GameObject model, Transform parent, string name)
    {
        var g = (GameObject)Object.Instantiate(model, parent);
        g.name = name;
        g.transform.localPosition = Vector3.zero;
        Remap(g);
        return g.transform;
    }

    // imported Blender materials -> URP Lit materials kept in Assets/Board/Wreck (by the Blender material name)
    static void Remap(GameObject g)
    {
        foreach (var r in g.GetComponentsInChildren<MeshRenderer>())
        {
            var mats = r.sharedMaterials;
            for (int i = 0; i < mats.Length; i++) if (mats[i]) mats[i] = Lit(mats[i].name);
            r.sharedMaterials = mats;
        }
    }

    static Material Lit(string name)
    {
        Color c; float metal = 0f, smooth = 0.15f, glow = 0f;
        switch (name)
        {
            case "Hull_Wood": c = new Color(0.33f, 0.19f, 0.11f); break;
            case "Deck_Plank": c = new Color(0.62f, 0.45f, 0.28f); break;
            case "Cabin_White": c = new Color(0.88f, 0.85f, 0.78f); break;
            case "Trim_Red": c = new Color(0.68f, 0.14f, 0.09f); break;
            case "Stack_Black": c = new Color(0.07f, 0.07f, 0.07f); smooth = 0.3f; break;
            case "Iron": c = new Color(0.22f, 0.22f, 0.24f); metal = 0.7f; smooth = 0.35f; break;
            case "Gold": c = new Color(1f, 0.76f, 0.18f); metal = 0.9f; smooth = 0.65f; glow = 0.35f; break;
            case "Window_Dark": c = new Color(0.07f, 0.06f, 0.05f); break;
            default: c = Color.grey; break;
        }
        string path = Folder + "/Wreck_" + name + ".mat";
        var m = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (!m) { m = new Material(Shader.Find("Universal Render Pipeline/Lit")); AssetDatabase.CreateAsset(m, path); }
        m.SetColor("_BaseColor", c); m.SetFloat("_Metallic", metal); m.SetFloat("_Smoothness", smooth);
        if (glow > 0f) { m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor", c * glow); m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None; }
        EditorUtility.SetDirty(m);
        return m;
    }

    static bool Near(BoardNode[] nodes, Vector3 p, float r)
    {
        foreach (var n in nodes) { var d = n.transform.position - p; d.y = 0f; if (d.sqrMagnitude < r * r) return true; }
        return false;
    }

    static bool NearLink(BoardNode[] nodes, Vector3 p, float r)
    {
        var q = new Vector2(p.x, p.z);
        foreach (var n in nodes)
            foreach (var l in n.links)
            {
                if (!l) continue;
                Vector2 a = new Vector2(n.transform.position.x, n.transform.position.z), b = new Vector2(l.transform.position.x, l.transform.position.z);
                var ab = b - a; float t = Mathf.Clamp01(Vector2.Dot(q - a, ab) / Mathf.Max(ab.sqrMagnitude, 1e-4f));
                if (Vector2.Distance(q, a + ab * t) < r) return true;
            }
        return false;
    }
}
