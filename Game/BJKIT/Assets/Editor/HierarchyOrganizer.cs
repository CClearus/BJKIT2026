using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

// Tools -> Board -> Organize Hierarchy
// 1. Unpacks the fbx map-props prefab instance (it becomes ordinary GameObjects, no link to the fbx).
// 2. Renames it "Props" and sorts its children into category folders.
// 3. Groups the scene roots into World / Board / Camera & Lighting.
// World positions never change (folders sit at identity, SetParent keeps world transforms).
// Safe to run again: it only moves things that are still in the old place.
public static class HierarchyOrganizer
{
    const string OldPropRoot = "ICTP camp game map assests";
    public const string PropRootName = "Props";
    const string AutoKey = "HierarchyOrganizer_Auto_v1";

    // First matching rule wins. Names are compared case-insensitively on the start of the name.
    static readonly (string folder, string[] prefixes)[] Rules =
    {
        ("Buildings",          new[] { "building" }),
        ("Fences & Signs",     new[] { "fence", "sign" }),
        ("Cacti & Plants",     new[] { "cac", "cas", "dead bush", "grass", "pebbles", "bush" }),
        ("Trees",              new[] { "deadtree", "tree" }),
        ("Bones",              new[] { "skull", "cartrigags", "bone" }),
        ("Mine props",         new[] { "rail", "minecart", "cylinder" }),
        ("Mesas & Rocks",      new[] { "hill", "sanded", "rock", "mesa" }),
        ("Background cliffs",  new[] { "cliff", "gliff", "plane" }),
    };
    const string OtherFolder = "Other props";

    [InitializeOnLoadMethod]
    static void AutoRun()
    {
        if (EditorPrefs.GetBool(AutoKey, false)) return;
        EditorApplication.delayCall += () =>
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode || EditorApplication.isCompiling) return;
            if (EditorPrefs.GetBool(AutoKey, false)) return;
            if (!GameObject.Find(OldPropRoot) && !GameObject.Find(PropRootName)) return; // wrong scene, try again later
            EditorPrefs.SetBool(AutoKey, true);
            Organize();
        };
    }

    [MenuItem("Tools/Board/Organize Hierarchy")]
    public static void Organize()
    {
        var scene = EditorSceneManager.GetActiveScene();
        if (!scene.IsValid() || string.IsNullOrEmpty(scene.path)) { Debug.LogError("[Hierarchy] Save the scene first."); return; }

        // backup
        var dir = Path.Combine(Path.GetDirectoryName(scene.path), "..", "Backups").Replace('\\', '/');
        Directory.CreateDirectory(dir);
        var backup = AssetDatabase.GenerateUniqueAssetPath(
            "Assets/Backups/" + Path.GetFileNameWithoutExtension(scene.path) + "_before_hierarchy_" + System.DateTime.Now.ToString("yyyyMMdd_HHmm") + ".unity");
        EditorSceneManager.SaveScene(scene);
        AssetDatabase.CopyAsset(scene.path, backup);

        Undo.IncrementCurrentGroup();
        int group = Undo.GetCurrentGroup();

        // --- 1. props: unpack + rename
        var props = GameObject.Find(PropRootName) ?? GameObject.Find(OldPropRoot);
        int moved = 0;
        if (props)
        {
            if (PrefabUtility.IsPartOfPrefabInstance(props))
            {
                var inst = PrefabUtility.GetOutermostPrefabInstanceRoot(props);
                PrefabUtility.UnpackPrefabInstance(inst, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);
            }
            props.name = PropRootName;

            var kids = new List<Transform>();
            foreach (Transform c in props.transform) kids.Add(c);
            var folders = new Dictionary<string, Transform>();
            foreach (var k in kids)
            {
                if (IsFolder(k.name)) continue;
                var f = FolderFor(k.name);
                if (!folders.TryGetValue(f, out var ft)) folders[f] = ft = GetOrMakeFolder(props.transform, f);
                k.SetParent(ft, true);
                moved++;
            }
            SortChildren(props.transform);
        }

        // --- 2. scene roots
        var world = Group("World", "Terrain", "Ocean", "Mine Mountain", PropRootName);
        var board = Group("Board Game", "Board", "Landmarks (placeholders)");
        var cam = Group("Camera & Lighting", "Main Camera", "Directional Light", "Global Volume");
        // order: camera, world, board, rest
        if (cam) cam.SetSiblingIndex(0);
        if (world) world.SetSiblingIndex(1);
        if (board) board.SetSiblingIndex(2);

        Undo.CollapseUndoOperations(group);
        EditorSceneManager.MarkSceneDirty(scene);
        EditorSceneManager.SaveScene(scene);
        Debug.Log("[Hierarchy] Done: " + moved + " props sorted into folders, props unpacked. Backup: " + backup);
    }

    static bool IsFolder(string n)
    {
        foreach (var r in Rules) if (r.folder == n) return true;
        return n == OtherFolder;
    }

    static string FolderFor(string name)
    {
        var n = name.ToLowerInvariant();
        foreach (var r in Rules)
            foreach (var p in r.prefixes)
                if (n.StartsWith(p)) return r.folder;
        return OtherFolder;
    }

    static Transform GetOrMakeFolder(Transform parent, string name)
    {
        var t = parent.Find(name);
        if (t) return t;
        var go = new GameObject(name);
        Undo.RegisterCreatedObjectUndo(go, "Organize");
        go.transform.SetParent(parent, false); // identity local = same world as parent
        return go.transform;
    }

    static void SortChildren(Transform root)
    {
        var list = new List<Transform>();
        foreach (Transform c in root) list.Add(c);
        list.Sort((a, b) => string.Compare(a.name, b.name, System.StringComparison.OrdinalIgnoreCase));
        for (int i = 0; i < list.Count; i++) list[i].SetSiblingIndex(i);
    }

    // Finds the named top-level objects (roots only) and puts them under one empty parent at world identity.
    static Transform Group(string groupName, params string[] names)
    {
        var existing = FindRoot(groupName);
        Transform parent = existing;
        foreach (var n in names)
        {
            var go = FindRoot(n);
            if (!go) continue;
            if (!parent)
            {
                var g = new GameObject(groupName);
                Undo.RegisterCreatedObjectUndo(g, "Organize");
                parent = g.transform;
            }
            go.SetParent(parent, true);
        }
        return parent;
    }

    static Transform FindRoot(string name)
    {
        foreach (var r in EditorSceneManager.GetActiveScene().GetRootGameObjects())
            if (r.name == name) return r.transform;
        return null;
    }
}

// Shared lookup for the other editor tools: finds a prop by name anywhere under "Props", including hidden ones.
public static class SceneProps
{
    public static Transform Find(string name)
    {
        var root = GameObject.Find(HierarchyOrganizer.PropRootName);
        if (!root) return null;
        foreach (var t in root.GetComponentsInChildren<Transform>(true))
            if (t != root.transform && t.name == name) return t;
        return null;
    }
}
