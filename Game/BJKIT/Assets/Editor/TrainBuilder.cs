using System.Collections.Generic;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

// The user's train set (Assets/+TRAIN ICTP camp game map.fbx) unpacked into two quiet spots that a script search found
// free of spaces, paths and props and inside the board camera (2026-12-08):
//   Station stop, south of the town: locomotive + tender + two passenger cars at the station building, on a short track.
//   Siding by the pyramids: cargo car + wood car on one track piece, the wagon cart beside them, loading.
// The fbx lays everything along local Z (locomotive at +Z, station on +X); each group keeps that layout, turned by `yaw`.
// Materials are swapped for the same-named ones in Assets/didy (the map's own). Tools > Board > Build Train / Remove Train.
public static class TrainBuilder
{
    const string RootName = "Railway";
    const string Model = "Assets/+TRAIN ICTP camp game map.fbx";
    const float RailTile = 22.5f, Gap = 0.5f;

    // group centre (world x, z) and heading: local +Z (the locomotive's way) points to (sin yaw, cos yaw)
    static readonly Vector2 StationAt = new Vector2(13f, 58f); const float StationYaw = 90f;
    static readonly Vector2 SidingAt = new Vector2(88f, 97f); const float SidingYaw = 50f;

    [MenuItem("Tools/Board/Build Train")]
    public static void Build()
    {
        Remove();
        var src = AssetDatabase.LoadAssetAtPath<GameObject>(Model);
        if (!src) { Debug.LogWarning("[Train] missing " + Model); return; }
        var props = GameObject.Find("Props");
        var root = new GameObject(RootName).transform;
        if (props) root.SetParent(props.transform, true);

        var tmp = (GameObject)Object.Instantiate(src);
        var parts = new Dictionary<string, Transform>();
        foreach (Transform c in tmp.transform) parts[c.name] = c;

        // station stop: rails, then the train from the front back, the station beside the cars
        var a = Group("Station stop", root, StationAt, StationYaw);
        Rails(a, parts["Rail.001"], 2);
        float front = 20.5f;
        foreach (var n in new[] { "Head T", "BottomT", "Pasenger B", "Pasenger2 B" }) front = Car(a, parts[n], front);
        Put(a, parts["Station"], new Vector3(6.0f, 0f, -6f));

        // siding: one rail piece, two goods cars, the wagon beside them
        var b = Group("Siding", root, SidingAt, SidingYaw);
        Rails(b, parts["Rail.001"], 1);
        front = 9.8f;
        foreach (var n in new[] { "Cargo B", "Wood B" }) front = Car(b, parts[n], front);
        Put(b, parts["Wagon Cart"], new Vector3(4.8f, 0f, 0f));   // far side of the track, so it does not hide the cars

        Object.DestroyImmediate(tmp);
        Remap(root);
        Ground(root);
        foreach (Transform g in root) Clear(g, root);
        EditorSceneManager.MarkSceneDirty(root.gameObject.scene);
        Debug.Log("[Train] built");
    }

    [MenuItem("Tools/Board/Remove Train")]
    public static void Remove()
    {
        var old = GameObject.Find(RootName);
        if (old) { Object.DestroyImmediate(old); EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene()); }
    }

    static Transform Group(string name, Transform root, Vector2 at, float yaw)
    {
        var g = new GameObject(name).transform;
        g.SetParent(root, false);
        g.position = new Vector3(at.x, Height(at), at.y);
        g.rotation = Quaternion.Euler(0f, yaw, 0f);
        return g;
    }

    // copies of the rail piece end to end, centred on the group
    static void Rails(Transform g, Transform rail, int count)
    {
        for (int i = 0; i < count; i++)
            Put(g, rail, new Vector3(0f, 0f, (i - (count - 1) / 2f) * RailTile), "Rail " + (i + 1));
    }

    // a car placed with its front at `front` (local z); returns where the next one starts
    static float Car(Transform g, Transform car, float front)
    {
        float len = Bounds(car).size.z;
        Put(g, car, new Vector3(0f, 0f, front - len / 2f));
        return front - len - Gap;
    }

    // a copy of a part whose footprint centre lands on `at` (x, z in the group); keeps the fbx's own height above the sand
    static void Put(Transform g, Transform part, Vector3 at, string name = null)
    {
        var copy = Object.Instantiate(part.gameObject).transform;
        copy.name = name ?? part.name;
        var b = Bounds(part);
        var offset = part.position - new Vector3(b.center.x, 0f, b.center.z);   // pivot relative to the footprint centre
        copy.SetParent(g, false);
        copy.localRotation = part.localRotation;
        copy.localScale = part.lossyScale;
        copy.localPosition = new Vector3(at.x, 0f, at.z) + offset;
    }

    // the track and its cars share one level (the highest sand under the track); the station and the wagon each sit on
    // the highest sand under their own footprint, so nothing sinks into a dune
    static void Ground(Transform root)
    {
        foreach (Transform g in root)
        {
            float track = float.MinValue;
            foreach (Transform piece in g) if (piece.name.StartsWith("Rail")) track = Mathf.Max(track, Top(piece));
            foreach (Transform piece in g)
            {
                bool own = piece.name == "Station" || piece.name == "Wagon Cart";
                piece.position += Vector3.up * ((own ? Top(piece) : track) - g.position.y);
            }
        }
    }

    // small props (cacti, rocks, clutter) standing on a group are moved out to the side it is nearest to
    static void Clear(Transform g, Transform railway)
    {
        float x0 = float.MaxValue, x1 = float.MinValue, z0 = float.MaxValue, z1 = float.MinValue;
        foreach (var r in g.GetComponentsInChildren<Renderer>())
        {
            var b = r.bounds;
            for (int i = 0; i < 4; i++)
            {
                var l = g.InverseTransformPoint(new Vector3(i < 2 ? b.min.x : b.max.x, 0f, i % 2 == 0 ? b.min.z : b.max.z));
                x0 = Mathf.Min(x0, l.x); x1 = Mathf.Max(x1, l.x); z0 = Mathf.Min(z0, l.z); z1 = Mathf.Max(z1, l.z);
            }
        }
        var props = GameObject.Find("Props");
        if (!props) return;
        var moved = new HashSet<Transform>();
        foreach (var r in props.GetComponentsInChildren<Renderer>())
        {
            if (r.transform.IsChildOf(railway) || Mathf.Max(r.bounds.size.x, r.bounds.size.z) > 5f) continue;
            var t = r.transform;
            while (t.parent && t.parent.GetComponent<Renderer>()) t = t.parent;   // the whole prop, e.g. a cactus with its flowers
            if (moved.Contains(t)) continue;
            var l = g.InverseTransformPoint(r.bounds.center);
            float pad = Mathf.Max(r.bounds.extents.x, r.bounds.extents.z) + 1f;
            if (l.x < x0 - pad || l.x > x1 + pad || l.z < z0 - pad || l.z > z1 + pad) continue;
            float to = (l.x - x0 < x1 - l.x) ? x0 - pad - 0.5f : x1 + pad + 0.5f;
            var before = t.position;
            var w = g.TransformPoint(new Vector3(to, 0f, l.z));
            float rise = before.y - Height(new Vector2(before.x, before.z));
            t.position = new Vector3(before.x + (w.x - g.TransformPoint(new Vector3(l.x, 0f, l.z)).x), 0f, before.z + (w.z - g.TransformPoint(new Vector3(l.x, 0f, l.z)).z));
            t.position = new Vector3(t.position.x, Height(new Vector2(t.position.x, t.position.z)) + rise, t.position.z);
            moved.Add(t);
            Debug.Log("[Train] moved " + t.name + " off the " + g.name);
        }
    }

    static float Top(Transform piece)
    {
        var b = Bounds(piece);
        float top = float.MinValue;
        for (float x = -0.5f; x <= 0.5f; x += 0.25f)
            for (float z = -0.5f; z <= 0.5f; z += 0.25f)
                top = Mathf.Max(top, Height(new Vector2(b.center.x + x * b.size.x * 0.8f, b.center.z + z * b.size.z * 0.8f)));
        return top;
    }

    static float Height(Vector2 p)
    {
        var t = Terrain.activeTerrain;
        return t ? t.SampleHeight(new Vector3(p.x, 0f, p.y)) + t.transform.position.y : 0f;
    }

    static Bounds Bounds(Transform t)
    {
        var rs = t.GetComponentsInChildren<Renderer>();
        var b = rs.Length > 0 ? rs[0].bounds : new Bounds(t.position, Vector3.zero);
        foreach (var r in rs) b.Encapsulate(r.bounds);
        return b;
    }

    // the fbx's embedded materials -> the map's own materials of the same name in Assets/didy
    static void Remap(Transform root)
    {
        foreach (var r in root.GetComponentsInChildren<Renderer>())
        {
            var mats = r.sharedMaterials;
            for (int i = 0; i < mats.Length; i++)
            {
                if (!mats[i]) continue;
                var m = AssetDatabase.LoadAssetAtPath<Material>("Assets/didy/" + mats[i].name + ".mat");
                if (m) mats[i] = m;
            }
            r.sharedMaterials = mats;
        }
    }
}
