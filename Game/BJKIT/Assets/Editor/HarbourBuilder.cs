using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using BJKIT.BoardGame;   // LighthouseLamp

// Lighthouse on a rock island + a small fishing port (pier with a T-head, derrick crane, crates, two moored boats) at
// the special n91. Models made in Blender via the MCP (collections "Lighthouse", "Pier", "Boats"):
// Assets/Board/Harbour/*.fbx. Imported axes: Blender +X = Unity -X, Blender -Y = Unity +Z (the lighthouse door and
// cottage face +Z, the board camera). Tools > Board > Build Harbour (rebuilds) / Remove Harbour.
public static class HarbourBuilder
{
    const string NodeId = "n91";
    const string RootName = "Harbour (n91)";
    const string Folder = "Assets/Board/Harbour";
    const float SeaLevel = 3.75f;   // the ocean surface (OceanBuilder)
    // offsets from the node (world metres). The sea is to -X; the beach path runs north (-Z) along the shore.
    static readonly Vector3 IslandAt = new Vector3(-13f, 0f, -6f);
    // The pier beside the island (user's choice, 2026-12-08), 3 m nearer the beach than first built. The board camera only
    // shows its tip in Play mode (it fits the spaces); moving it up the coast into frame was tried and undone.
    static readonly Vector3 PierAt = new Vector3(-2f, 0f, 8f);  // shore end; the pier runs out along its local -X
    const float PierYaw = 0f, PierScale = 1f;
    static readonly Vector3 SloopAt = new Vector3(-22f, 0f, 5.5f);   // boats in the pier's own frame (metres)
    static readonly Vector3 RowAt = new Vector3(-11f, 0f, -4.4f);

    [MenuItem("Tools/Board/Build Harbour")]
    public static void Build()
    {
        Remove();
        BoardNode node = null;
        var nodes = Object.FindObjectsByType<BoardNode>(FindObjectsSortMode.None);
        foreach (var n in nodes) if (n.id == NodeId) node = n;
        if (!node) { Debug.LogWarning("[Harbour] node " + NodeId + " not found"); return; }
        var np = node.transform.position;

        var parent = GameObject.Find("Props");
        var root = new GameObject(RootName).transform;
        if (parent) root.SetParent(parent.transform, true);
        root.position = new Vector3(np.x, SeaLevel, np.z);

        var lighthouse = Place("Lighthouse", root, IslandAt, 0f);
        if (lighthouse) Lantern(lighthouse);
        var pier = Place("Pier", root, PierAt, PierYaw);
        if (pier) pier.localScale = Vector3.one * PierScale;
        var pierRot = Quaternion.Euler(0f, PierYaw, 0f);
        var boats = AssetDatabase.LoadAssetAtPath<GameObject>(Folder + "/Boats.fbx");
        if (boats)
        {
            // each boat is one pivot at the waterline that BoatFloat rocks; the parts sit under it
            var big = Floater("Faering", root, PierAt + pierRot * (SloopAt * PierScale), PierYaw, 7f, 1.75f, 0.5f, 1f);   // Nordic clinker rowing boats, varnished (user's photo)
            var small = Floater("Small faering", root, PierAt + pierRot * (RowAt * PierScale), PierYaw + 12f, 4.6f, 1.3f, 0.3f, 7f);
            var tmp = Object.Instantiate(boats);
            foreach (Transform part in new System.Collections.Generic.List<Transform>(tmp.GetComponentsInChildren<Transform>()))
            {
                if (part == tmp.transform) continue;
                part.SetParent(part.name.StartsWith("Faering") ? big : small, false);
                part.localPosition = Vector3.zero; part.localRotation = Quaternion.identity;
                part.name = part.name.Substring(part.name.IndexOf('_') + 1);
                Remap(part.gameObject);
            }
            Object.DestroyImmediate(tmp);
        }

        // warn if anything ended up on the board
        foreach (var r in root.GetComponentsInChildren<Renderer>())
            foreach (var n in nodes)
            {
                var b = r.bounds; var p = n.transform.position; p.y = b.center.y;
                if (b.SqrDistance(p) < 2.5f * 2.5f) Debug.LogWarning("[Harbour] " + r.name + " is close to node " + n.id);
            }

        EditorSceneManager.MarkSceneDirty(root.gameObject.scene);
        Debug.Log("[Harbour] built at " + root.position);
    }

    [MenuItem("Tools/Board/Remove Harbour")]
    public static void Remove()
    {
        var old = GameObject.Find(RootName);
        if (old) { Object.DestroyImmediate(old); EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene()); }
    }

    static Transform Floater(string name, Transform root, Vector3 at, float yaw, float length, float beam, float lag, float seed)
    {
        var g = new GameObject(name).transform;
        g.SetParent(root, false);
        g.localPosition = at + Vector3.down * 0.05f;
        g.localRotation = Quaternion.Euler(0f, yaw, 0f);
        var f = g.gameObject.AddComponent<BoatFloat>();
        f.length = length; f.beam = beam; f.lag = lag; f.seed = seed;
        return g;
    }

    // the lantern room: clear glass, a bright bulb, a turning lens and two light beams sweeping round (LighthouseLamp)
    static void Lantern(Transform lighthouse)
    {
        Renderer lantern = null;
        foreach (var r in lighthouse.GetComponentsInChildren<MeshRenderer>()) if (r.name.Contains("Lamp_Glow")) lantern = r;
        if (!lantern) { Debug.LogWarning("[Harbour] no lantern mesh (LH_Lamp_Glow) in Lighthouse.fbx"); return; }
        lantern.sharedMaterial = Glass();
        lantern.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        var b = lantern.bounds;

        var lamp = new GameObject("Lamp").transform;
        lamp.SetParent(lighthouse, true);
        lamp.position = b.center + Vector3.up * 0.35f;   // centre of the window band, above the gallery floor
        var core = GameObject.CreatePrimitive(PrimitiveType.Sphere);
        core.name = "Bulb"; Object.DestroyImmediate(core.GetComponent<Collider>());
        core.transform.SetParent(lamp, false); core.transform.localScale = Vector3.one * 0.55f;
        var coreR = core.GetComponent<Renderer>(); coreR.sharedMaterial = Lit("Lamp_Core"); coreR.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;

        var turner = new GameObject("Turner").transform;
        turner.SetParent(lamp, false);
        // lens: two small bright panels, one behind each beam, so the lantern stays see-through as they turn
        for (int i = 0; i < 2; i++)
        {
            var slat = GameObject.CreatePrimitive(PrimitiveType.Cube);
            slat.name = "Lens"; Object.DestroyImmediate(slat.GetComponent<Collider>());
            slat.transform.SetParent(turner, false);
            float a = 90f + i * 180f;   // +X / -X, the beam directions
            slat.transform.localRotation = Quaternion.Euler(0f, a, 0f);
            slat.transform.localPosition = Quaternion.Euler(0f, a, 0f) * new Vector3(0f, 0f, 0.36f);
            slat.transform.localScale = new Vector3(0.5f, 0.8f, 0.06f);
            var sr = slat.GetComponent<Renderer>(); sr.sharedMaterial = Lit("Lens"); sr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        }
        // two beams, opposite ways, tipped a little down toward the sea
        var beamMat = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Harbour_LightBeam.mat");
        if (!beamMat) { beamMat = new Material(Shader.Find("BJKIT/LightBeam")); AssetDatabase.CreateAsset(beamMat, Folder + "/Harbour_LightBeam.mat"); }
        var cone = BeamMesh(26f, 0.35f, 4.2f, 20);
        foreach (var yaw in new[] { 0f, 180f })
        {
            var g = new GameObject("Beam");
            g.transform.SetParent(turner, false);
            g.transform.localRotation = Quaternion.Euler(0f, yaw, -4f);
            g.AddComponent<MeshFilter>().sharedMesh = cone;
            var mr = g.AddComponent<MeshRenderer>(); mr.sharedMaterial = beamMat;
            mr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; mr.receiveShadows = false;
        }
        var anim = lamp.gameObject.AddComponent<LighthouseLamp>();
        anim.turner = turner; anim.core = coreR;
    }

    // open cone along local +X from the lamp: uv.y = 0 at the lamp, 1 at the far end (the shader fades along it)
    static Mesh BeamMesh(float length, float r0, float r1, int seg)
    {
        var v = new System.Collections.Generic.List<Vector3>(); var uv = new System.Collections.Generic.List<Vector2>(); var tri = new System.Collections.Generic.List<int>();
        for (int i = 0; i <= seg; i++)
        {
            float a = i * Mathf.PI * 2f / seg, c = Mathf.Cos(a), s = Mathf.Sin(a);
            v.Add(new Vector3(0f, c * r0, s * r0)); uv.Add(new Vector2((float)i / seg, 0f));
            v.Add(new Vector3(length, c * r1, s * r1)); uv.Add(new Vector2((float)i / seg, 1f));
            if (i > 0) { int k = i * 2; tri.AddRange(new[] { k - 2, k, k - 1, k - 1, k, k + 1 }); }
        }
        var m = new Mesh { name = "LighthouseBeam" };
        m.SetVertices(v); m.SetUVs(0, uv); m.SetTriangles(tri, 0); m.RecalculateNormals(); m.RecalculateBounds();
        return m;
    }

    // clear, very shiny glass (URP Lit, transparent)
    static Material Glass()
    {
        string path = Folder + "/Harbour_Glass.mat";
        var m = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (!m) { m = new Material(Shader.Find("Universal Render Pipeline/Lit")); AssetDatabase.CreateAsset(m, path); }
        m.SetColor("_BaseColor", new Color(0.78f, 0.92f, 1f, 0.22f));
        m.SetFloat("_Smoothness", 0.97f); m.SetFloat("_Metallic", 0f);
        m.SetFloat("_Surface", 1f); m.SetFloat("_Blend", 0f);
        m.SetFloat("_SrcBlend", (float)UnityEngine.Rendering.BlendMode.SrcAlpha);
        m.SetFloat("_DstBlend", (float)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
        m.SetFloat("_ZWrite", 0f);
        m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
        m.renderQueue = (int)UnityEngine.Rendering.RenderQueue.Transparent;
        m.SetOverrideTag("RenderType", "Transparent");
        EditorUtility.SetDirty(m);
        return m;
    }

    static Transform Place(string model, Transform root, Vector3 at, float yaw)
    {
        var src = AssetDatabase.LoadAssetAtPath<GameObject>(Folder + "/" + model + ".fbx");
        if (!src) { Debug.LogWarning("[Harbour] missing " + model + ".fbx"); return null; }
        var g = (GameObject)Object.Instantiate(src, root);
        g.name = model;
        g.transform.localPosition = at;
        g.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
        Remap(g);
        return g.transform;
    }

    // imported Blender materials -> URP Lit materials in Assets/Board/Harbour (by the Blender material name)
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
            case "LH_White": c = new Color(0.93f, 0.92f, 0.88f); break;
            case "LH_Red": c = new Color(0.72f, 0.13f, 0.1f); break;
            case "Lamp_Glow": c = new Color(1f, 0.86f, 0.45f); glow = 2.5f; break;
            case "Rock_Grey": c = new Color(0.47f, 0.43f, 0.38f); break;
            case "Rock_Dark": c = new Color(0.34f, 0.31f, 0.28f); break;
            case "Hull_Wood": c = new Color(0.33f, 0.19f, 0.11f); break;
            case "Deck_Plank": c = new Color(0.62f, 0.45f, 0.28f); break;
            case "Iron": c = new Color(0.22f, 0.22f, 0.24f); metal = 0.7f; smooth = 0.35f; break;
            case "Window_Dark": c = new Color(0.07f, 0.06f, 0.05f); break;
            case "Sail_Cream": c = new Color(0.92f, 0.88f, 0.76f); break;
            case "Boat_Blue": c = new Color(0.18f, 0.36f, 0.6f); smooth = 0.3f; break;
            case "Boat_Green": c = new Color(0.2f, 0.45f, 0.32f); smooth = 0.3f; break;
            case "Boat_Varnish": c = new Color(0.72f, 0.4f, 0.16f); smooth = 0.62f; break;
            case "Boat_VarnishLight": c = new Color(0.84f, 0.55f, 0.27f); smooth = 0.55f; break;
            case "Rope": c = new Color(0.75f, 0.65f, 0.45f); break;
            case "Lamp_Core": c = new Color(1f, 0.9f, 0.6f); glow = 5f; break;
            case "Lens": c = new Color(0.85f, 0.95f, 1f); smooth = 0.9f; glow = 1.4f; break;
            default: c = Color.grey; break;
        }
        string path = Folder + "/Harbour_" + name + ".mat";
        var m = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (!m) { m = new Material(Shader.Find("Universal Render Pipeline/Lit")); AssetDatabase.CreateAsset(m, path); }
        m.SetColor("_BaseColor", c); m.SetFloat("_Metallic", metal); m.SetFloat("_Smoothness", smooth);
        if (glow > 0f) { m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor", c * glow); m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None; }
        EditorUtility.SetDirty(m);
        return m;
    }
}
