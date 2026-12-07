using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using BJKIT.BoardGame;

// Small wooden western hardware store next to the Eagle Peak special (n13): plank shack with a false front,
// "HARDWARE" sign, porch with an awning, barrels and crates. Uses the mine's wood materials so it matches.
// Tools > Board > Build Hardware Shop (rebuilds) / Remove Hardware Shop.
public static class HardwareShopBuilder
{
    const string NodeId = "n13";
    const string RootName = "Hardware Shop (n13)";
    // offset from the node (world metres) and turn: the links leave n13 to -X (n14) and +Z; +X is the cliff rock.
    // The shop stands on the open sand behind the n13-n14 path (-Z = up on the board camera), its front to the camera (+Z).
    static readonly Vector3 Offset = new Vector3(-5.5f, 0f, -10f);
    const float Yaw = 10f;
    const float Size = 1.5f;   // whole shop scale: big enough to read from the board camera
    const string Mats = "Assets/Board/Mountain/";

    [MenuItem("Tools/Board/Build Hardware Shop")]
    public static void Build()
    {
        Remove();
        BoardNode node = null;
        foreach (var n in Object.FindObjectsByType<BoardNode>(FindObjectsSortMode.None)) if (n.id == NodeId) node = n;
        if (!node) { Debug.LogWarning("[Hardware Shop] node " + NodeId + " not found"); return; }

        var plank = Load("Mine_Plank"); var plank2 = Load("Mine_Plank2"); var timber = Load("Mine_Timber");
        var sign = Load("Mine_Sign"); var metal = Load("Mine_Metal"); var text = Load("Mine_SignText");

        var parent = GameObject.Find("Props");
        var root = new GameObject(RootName);
        if (parent) root.transform.SetParent(parent.transform, true);
        var pos = node.transform.position + Offset;
        var terrain = Terrain.activeTerrain;
        if (terrain) pos.y = terrain.SampleHeight(pos) + terrain.transform.position.y;
        root.transform.position = pos;
        root.transform.rotation = Quaternion.Euler(0f, Yaw, 0f);
        root.transform.localScale = Vector3.one * Size;
        var t = root.transform;

        // shack (front = +Z), sunk a little so it sits on sloped sand
        Part("Walls", t, PrimitiveType.Cube, new Vector3(0f, 1.9f, 0f), new Vector3(5f, 4.2f, 4.2f), Vector3.zero, plank);
        Part("Roof L", t, PrimitiveType.Cube, new Vector3(-1.3f, 4.35f, -0.2f), new Vector3(2.9f, 0.22f, 4.8f), new Vector3(0f, 0f, 22f), timber);
        Part("Roof R", t, PrimitiveType.Cube, new Vector3(1.3f, 4.35f, -0.2f), new Vector3(2.9f, 0.22f, 4.8f), new Vector3(0f, 0f, -22f), timber);
        // false front: the tall flat facade of a frontier store, with the sign on it
        Part("False front", t, PrimitiveType.Cube, new Vector3(0f, 3.4f, 2.15f), new Vector3(5.4f, 4.6f, 0.25f), Vector3.zero, plank2);
        Part("Front cap", t, PrimitiveType.Cube, new Vector3(0f, 5.75f, 2.2f), new Vector3(5.8f, 0.25f, 0.45f), Vector3.zero, timber);
        Part("Sign board", t, PrimitiveType.Cube, new Vector3(0f, 4.7f, 2.33f), new Vector3(4.4f, 1.0f, 0.12f), Vector3.zero, sign);
        Label(t, "HARDWARE", new Vector3(0f, 4.72f, 2.42f), 3.9f, text);
        // door and window
        Part("Door", t, PrimitiveType.Cube, new Vector3(-0.9f, 1.15f, 2.3f), new Vector3(1.1f, 2.2f, 0.1f), Vector3.zero, timber);
        Part("Window", t, PrimitiveType.Cube, new Vector3(1.2f, 1.6f, 2.3f), new Vector3(1.5f, 1.0f, 0.1f), Vector3.zero, metal);
        Part("Window frame", t, PrimitiveType.Cube, new Vector3(1.2f, 1.6f, 2.28f), new Vector3(1.75f, 1.25f, 0.08f), Vector3.zero, timber);
        // porch: deck, posts, awning
        Part("Deck", t, PrimitiveType.Cube, new Vector3(0f, 0.2f, 3.3f), new Vector3(5.6f, 0.3f, 2.2f), Vector3.zero, plank2);
        Part("Post L", t, PrimitiveType.Cube, new Vector3(-2.6f, 1.45f, 4.25f), new Vector3(0.22f, 2.6f, 0.22f), Vector3.zero, timber);
        Part("Post R", t, PrimitiveType.Cube, new Vector3(2.6f, 1.45f, 4.25f), new Vector3(0.22f, 2.6f, 0.22f), Vector3.zero, timber);
        Part("Awning", t, PrimitiveType.Cube, new Vector3(0f, 2.85f, 3.35f), new Vector3(5.9f, 0.15f, 2.3f), new Vector3(-12f, 0f, 0f), timber);
        // goods out front
        Part("Barrel 1", t, PrimitiveType.Cylinder, new Vector3(-2.0f, 0.95f, 3.6f), new Vector3(0.75f, 0.5f, 0.75f), Vector3.zero, timber);
        Part("Barrel 1 band", t, PrimitiveType.Cylinder, new Vector3(-2.0f, 1.05f, 3.6f), new Vector3(0.8f, 0.05f, 0.8f), Vector3.zero, metal);
        Part("Barrel 2", t, PrimitiveType.Cylinder, new Vector3(-3.3f, 0.5f, 2.6f), new Vector3(0.75f, 0.5f, 0.75f), Vector3.zero, timber);
        Part("Crate 1", t, PrimitiveType.Cube, new Vector3(3.4f, 0.45f, 2.9f), Vector3.one * 0.9f, new Vector3(0f, 15f, 0f), plank);
        Part("Crate 2", t, PrimitiveType.Cube, new Vector3(3.5f, 1.3f, 2.85f), Vector3.one * 0.75f, new Vector3(0f, -10f, 0f), plank2);
        Part("Crate 3", t, PrimitiveType.Cube, new Vector3(3.3f, 0.4f, 4.0f), Vector3.one * 0.8f, new Vector3(0f, 35f, 0f), plank2);
        // a shovel leaning on the porch post: the trade, at a glance
        Part("Shovel handle", t, PrimitiveType.Cylinder, new Vector3(2.3f, 1.25f, 4.45f), new Vector3(0.08f, 1.1f, 0.08f), new Vector3(0f, 0f, 14f), timber);
        Part("Shovel blade", t, PrimitiveType.Cube, new Vector3(2.55f, 0.3f, 4.45f), new Vector3(0.45f, 0.55f, 0.06f), new Vector3(0f, 0f, 14f), metal);

        // colour accents so it reads from far away: striped awning, red pennant, warm lantern
        var red = Colour("Shop_Red", new Color(0.78f, 0.16f, 0.12f), 0f);
        var cream = Colour("Shop_Cream", new Color(0.96f, 0.9f, 0.76f), 0f);
        var green = Colour("Shop_Green", new Color(0.2f, 0.5f, 0.3f), 0f);
        var glow = Colour("Shop_Lamp", new Color(1f, 0.78f, 0.35f), 2.2f);
        for (int i = 0; i < 6; i++)
            Part("Awning stripe " + i, t, PrimitiveType.Cube, new Vector3(-2.45f + i * 0.98f, 2.95f, 3.35f), new Vector3(0.98f, 0.05f, 2.35f), new Vector3(-12f, 0f, 0f), i % 2 == 0 ? red : cream);
        Part("Trim", t, PrimitiveType.Cube, new Vector3(0f, 4.05f, 2.31f), new Vector3(5.4f, 0.18f, 0.1f), Vector3.zero, green);
        Part("Door paint", t, PrimitiveType.Cube, new Vector3(-0.9f, 1.15f, 2.36f), new Vector3(0.9f, 2.0f, 0.04f), Vector3.zero, green);
        // flagpole with a red pennant on the roof
        Part("Flagpole", t, PrimitiveType.Cylinder, new Vector3(2.3f, 6.8f, 2.1f), new Vector3(0.08f, 1.3f, 0.08f), Vector3.zero, timber);
        Part("Pennant", t, PrimitiveType.Cube, new Vector3(2.85f, 7.7f, 2.1f), new Vector3(1.0f, 0.55f, 0.04f), Vector3.zero, red);
        // lanterns either side of the door
        Part("Lantern L", t, PrimitiveType.Cube, new Vector3(-1.75f, 2.3f, 2.45f), new Vector3(0.22f, 0.32f, 0.22f), Vector3.zero, glow);
        Part("Lantern R", t, PrimitiveType.Cube, new Vector3(0.0f, 2.3f, 2.45f), new Vector3(0.22f, 0.32f, 0.22f), Vector3.zero, glow);
        // chimney with a stove pipe
        Part("Stove pipe", t, PrimitiveType.Cylinder, new Vector3(-1.4f, 5.4f, -1.2f), new Vector3(0.35f, 0.9f, 0.35f), Vector3.zero, metal);
        // lean-to shed on the left with a lumber stack
        Part("Shed roof", t, PrimitiveType.Cube, new Vector3(-3.6f, 2.7f, 0.2f), new Vector3(2.4f, 0.15f, 3.6f), new Vector3(0f, 0f, 14f), timber);
        Part("Shed post F", t, PrimitiveType.Cube, new Vector3(-4.6f, 1.2f, 1.8f), new Vector3(0.18f, 2.4f, 0.18f), Vector3.zero, timber);
        Part("Shed post B", t, PrimitiveType.Cube, new Vector3(-4.6f, 1.2f, -1.4f), new Vector3(0.18f, 2.4f, 0.18f), Vector3.zero, timber);
        for (int i = 0; i < 4; i++)
            for (int j = 0; j < 3 - i % 2; j++)
                Part("Lumber", t, PrimitiveType.Cube, new Vector3(-3.95f + j * 0.33f + (i % 2) * 0.16f, 0.15f + i * 0.3f, 0.2f), new Vector3(0.3f, 0.28f, 3.0f), Vector3.zero, i % 2 == 0 ? plank : plank2);
        // supply wagon out front on the right, loaded with crates and a sack
        var wagon = new GameObject("Wagon").transform;
        wagon.SetParent(t, false); wagon.localPosition = new Vector3(5.6f, 0f, 2.2f); wagon.localRotation = Quaternion.Euler(0f, -20f, 0f);
        Part("Bed", wagon, PrimitiveType.Cube, new Vector3(0f, 1.0f, 0f), new Vector3(1.8f, 0.25f, 3.2f), Vector3.zero, plank2);
        Part("Side L", wagon, PrimitiveType.Cube, new Vector3(-0.88f, 1.35f, 0f), new Vector3(0.08f, 0.5f, 3.2f), Vector3.zero, timber);
        Part("Side R", wagon, PrimitiveType.Cube, new Vector3(0.88f, 1.35f, 0f), new Vector3(0.08f, 0.5f, 3.2f), Vector3.zero, timber);
        foreach (var w in new[] { new Vector3(-1.0f, 0.55f, 1.1f), new Vector3(1.0f, 0.55f, 1.1f), new Vector3(-1.0f, 0.55f, -1.1f), new Vector3(1.0f, 0.55f, -1.1f) })
            Part("Wheel", wagon, PrimitiveType.Cylinder, w, new Vector3(1.1f, 0.06f, 1.1f), new Vector3(0f, 0f, 90f), timber);
        Part("Tongue", wagon, PrimitiveType.Cube, new Vector3(0f, 0.75f, 2.4f), new Vector3(0.12f, 0.12f, 1.8f), new Vector3(-8f, 0f, 0f), timber);
        Part("Load crate", wagon, PrimitiveType.Cube, new Vector3(-0.3f, 1.55f, -0.6f), Vector3.one * 0.85f, new Vector3(0f, 12f, 0f), plank);
        Part("Load crate 2", wagon, PrimitiveType.Cube, new Vector3(0.35f, 1.45f, 0.6f), Vector3.one * 0.65f, new Vector3(0f, -8f, 0f), plank2);
        Part("Sack", wagon, PrimitiveType.Sphere, new Vector3(0.3f, 1.5f, -0.5f), new Vector3(0.7f, 0.5f, 0.6f), Vector3.zero, cream);
        // hitching rail and a water trough by the porch
        Part("Rail", t, PrimitiveType.Cube, new Vector3(-1.5f, 0.95f, 5.3f), new Vector3(2.6f, 0.12f, 0.12f), Vector3.zero, timber);
        Part("Rail post L", t, PrimitiveType.Cube, new Vector3(-2.7f, 0.5f, 5.3f), new Vector3(0.15f, 1.0f, 0.15f), Vector3.zero, timber);
        Part("Rail post R", t, PrimitiveType.Cube, new Vector3(-0.3f, 0.5f, 5.3f), new Vector3(0.15f, 1.0f, 0.15f), Vector3.zero, timber);
        Part("Trough", t, PrimitiveType.Cube, new Vector3(1.2f, 0.3f, 5.3f), new Vector3(1.6f, 0.55f, 0.6f), Vector3.zero, plank2);
        // tool rack on the right wall: pick, axe, saw
        Part("Rack", t, PrimitiveType.Cube, new Vector3(2.56f, 1.6f, 0.6f), new Vector3(0.08f, 0.15f, 2.4f), Vector3.zero, timber);
        Part("Pick", t, PrimitiveType.Cube, new Vector3(2.62f, 1.25f, 1.3f), new Vector3(0.06f, 0.9f, 0.08f), Vector3.zero, timber);
        Part("Pick head", t, PrimitiveType.Cube, new Vector3(2.66f, 1.7f, 1.3f), new Vector3(0.06f, 0.1f, 0.8f), Vector3.zero, metal);
        Part("Axe", t, PrimitiveType.Cube, new Vector3(2.62f, 1.25f, 0.3f), new Vector3(0.06f, 0.85f, 0.07f), Vector3.zero, timber);
        Part("Axe head", t, PrimitiveType.Cube, new Vector3(2.66f, 1.6f, 0.15f), new Vector3(0.06f, 0.3f, 0.3f), Vector3.zero, metal);
        // roadside sign post pointing at the store
        Part("Sign post", t, PrimitiveType.Cube, new Vector3(4.2f, 1.1f, 5.6f), new Vector3(0.18f, 2.2f, 0.18f), Vector3.zero, timber);
        Part("Arrow board", t, PrimitiveType.Cube, new Vector3(3.75f, 1.9f, 5.62f), new Vector3(1.4f, 0.45f, 0.08f), Vector3.zero, sign);
        Label(t, "TOOLS", new Vector3(3.75f, 1.9f, 5.68f), 1.1f, text);

        EditorSceneManager.MarkSceneDirty(root.scene);
        Selection.activeGameObject = root;
    }

    [MenuItem("Tools/Board/Remove Hardware Shop")]
    public static void Remove()
    {
        var old = GameObject.Find(RootName);
        if (old) { Object.DestroyImmediate(old); EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene()); }
    }

    // plain URP Lit colour material kept in Assets/Board/Shop (emission > 0 = glows)
    internal static Material Colour(string name, Color c, float emission)
    {
        if (!AssetDatabase.IsValidFolder("Assets/Board/Shop")) AssetDatabase.CreateFolder("Assets/Board", "Shop");
        string path = "Assets/Board/Shop/" + name + ".mat";
        var m = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (!m) { m = new Material(Shader.Find("Universal Render Pipeline/Lit")); AssetDatabase.CreateAsset(m, path); }
        m.SetColor("_BaseColor", c);
        m.SetFloat("_Smoothness", 0.15f);
        if (emission > 0f) { m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor", c * emission); m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.None; }
        EditorUtility.SetDirty(m);
        return m;
    }

    static Material Load(string name)
    {
        var m = AssetDatabase.LoadAssetAtPath<Material>(Mats + name + ".mat");
        if (!m) Debug.LogWarning("[Hardware Shop] missing material " + name + " (run Build Mine Mountain once)");
        return m;
    }

    internal static void Part(string name, Transform parent, PrimitiveType shape, Vector3 pos, Vector3 scale, Vector3 euler, Material mat)
    {
        var g = GameObject.CreatePrimitive(shape);
        g.name = name;
        Object.DestroyImmediate(g.GetComponent<Collider>());
        g.transform.SetParent(parent, false);
        g.transform.localPosition = pos;
        g.transform.localScale = scale;
        g.transform.localRotation = Quaternion.Euler(euler);
        if (mat) g.GetComponent<Renderer>().sharedMaterial = mat;
    }

    static void Label(Transform parent, string text, Vector3 pos, float width, Material mat)
    {
        var g = new GameObject("Text " + text);
        g.transform.SetParent(parent, false);
        g.transform.localPosition = pos;
        g.transform.localRotation = Quaternion.Euler(0f, 180f, 0f);   // TextMesh reads along -Z; this faces +Z (the shop front)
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
        if (mat) r.sharedMaterial = mat;
        r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        float w = r.bounds.size.x;
        if (w > 0.01f) g.transform.localScale *= width / w;
    }
}
