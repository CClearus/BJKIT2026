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
        Drape(root);   // bend these rails onto the sand, cars with them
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

    // ---------- track that follows the sand (2026-12-08, user: parts floated over the dips) ----------
    // Works on every track piece in the scene made from the train fbx's rail ("Rail.001" with its "Rail sticks1.001"
    // sleepers), the user's hand-laid line ("Rail" in the scene) as well as Build Train's. Each piece is bent along its
    // own direction: every vertex keeps its height above the piece's underside, and the underside follows a smoothed line
    // of the sand (the highest sand across the track's width, so it cuts into a dune top by BuryMax at most). Sampling
    // runs SmoothRadius past each end, so neighbouring pieces meet at the same height. Always starts from the fbx's own
    // meshes, so it can run again. Train cars standing on the track are lifted / lowered and tilted by how much the
    // rails under their front and back wheels changed; their pose before the first drape is kept in Train/poses.json,
    // so running it again does not stack (a car moved by hand since then starts from where it was put).
    const float DrapeStep = 0.5f;     // m between height samples along the track
    const float SmoothRadius = 3f;    // m: rails bend gently instead of copying every ripple
    const float BuryMax = 0.15f;      // m the track may sink into the top of a dune
    const float Sink = 0.04f;         // m the sleepers sit into the sand, so no light shows under them
    const float CarReach = 4f;        // m: a car this close to a track rides it
    const float MaxEdge = 0.75f;      // m: longest mesh edge before bending (rails are cut to this)
    const string MeshDir = "Assets/Board/Train";
    const string PoseFile = MeshDir + "/poses.json";
    static readonly string[] CarNames = { "Head T", "BottomT", "Pasenger B", "Pasenger2 B", "Cargo B", "Wood B", "Wagon Cart" };

    [MenuItem("Tools/Board/Drape Track On Sand")]
    public static void DrapeMenu()
    {
        int n = Drape();
        if (n == 0) Debug.LogWarning("[Train] no track pieces from the train model in the scene");
        EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());
    }

    // one straight track piece: where it runs (horizontal), how it was tilted, and the sand line it now follows
    class Piece
    {
        public Transform T; public List<MeshFilter> Parts = new List<MeshFilter>();
        public Vector3 C, Dir; public float S0, S1, Half, Slope, Under0; public Line Line;
        public float S(Vector3 w) => Vector3.Dot(new Vector3(w.x - C.x, 0f, w.z - C.z), Dir);
        public float Old(Vector3 w) => Slope * S(w) + Under0;                 // old underside under a point
        public float New(Vector3 w) => Line.At(S(w)) - Sink;                  // new underside under a point
        public float Dist(Vector3 w)
        {
            float s = Mathf.Clamp(S(w), S0, S1);
            var p = C + Dir * s;
            return new Vector2(w.x - p.x, w.z - p.z).magnitude;
        }
    }

    static int Drape(Transform only = null)
    {
        var originals = new Dictionary<string, Mesh>();
        foreach (var a in AssetDatabase.LoadAllAssetsAtPath(Model)) if (a is Mesh m) originals[m.name] = m;
        if (!AssetDatabase.IsValidFolder(MeshDir)) AssetDatabase.CreateFolder("Assets/Board", "Train");

        var pieces = FindPieces(originals, only);
        foreach (var p in pieces) Bend(p, originals);
        Cars(pieces, only);
        AssetDatabase.SaveAssets();
        Debug.Log($"[Train] draped {pieces.Count} track pieces onto the sand");
        return pieces.Count;
    }

    // the fbx mesh a rail mesh came from: a bent copy is saved as "<original>__<scene path>.asset" (Unity names the mesh
    // after its file), so the part before "__" is the original's name (spaces made "_" by Safe)
    static string OrigName(Mesh m)
    {
        if (!AssetDatabase.GetAssetPath(m).StartsWith(MeshDir + "/")) return m.name;
        string head = m.name.Split(new[] { "__" }, System.StringSplitOptions.None)[0];
        foreach (var known in new[] { "Rail.001", "Rail sticks1.001" }) if (Safe(known) == head) return known;
        return head;
    }

    static List<Piece> FindPieces(Dictionary<string, Mesh> originals, Transform only)
    {
        var list = new List<Piece>();
        var taken = new HashSet<MeshFilter>();
        var all = Object.FindObjectsByType<MeshFilter>(FindObjectsInactive.Exclude);
        foreach (var mf in all)   // a rail with the sleepers under it = one piece
        {
            if (!mf.sharedMesh || OrigName(mf.sharedMesh) != "Rail.001") continue;
            if (only && !mf.transform.IsChildOf(only)) continue;
            var p = new Piece { T = mf.transform };
            foreach (var k in mf.GetComponentsInChildren<MeshFilter>()) if (k.sharedMesh && originals.ContainsKey(OrigName(k.sharedMesh))) { p.Parts.Add(k); taken.Add(k); }
            list.Add(p);
        }
        foreach (var mf in all)   // sleepers lying on their own
        {
            if (taken.Contains(mf) || !mf.sharedMesh || OrigName(mf.sharedMesh) != "Rail sticks1.001") continue;
            if (only && !mf.transform.IsChildOf(only)) continue;
            var p = new Piece { T = mf.transform }; p.Parts.Add(mf); list.Add(p);
        }
        foreach (var p in list) Measure(p, originals);
        return list;
    }

    // direction = the rail mesh's longest axis laid flat; tilt and underside from the fbx's own vertices where they stand now
    static void Measure(Piece p, Dictionary<string, Mesh> originals)
    {
        var main = p.Parts[0];
        var o = originals[OrigName(main.sharedMesh)];
        var sz = o.bounds.size;
        var axisLocal = sz.x >= sz.y && sz.x >= sz.z ? Vector3.right : sz.y >= sz.z ? Vector3.up : Vector3.forward;
        var axis = main.transform.TransformDirection(axisLocal);
        var flat = new Vector3(axis.x, 0f, axis.z);
        p.Dir = flat.sqrMagnitude > 1e-6f ? flat.normalized : Vector3.forward;
        p.Slope = flat.magnitude > 1e-4f ? axis.y / flat.magnitude : 0f;
        p.C = main.transform.TransformPoint(o.bounds.center);

        p.S0 = float.MaxValue; p.S1 = float.MinValue; p.Half = 0f; p.Under0 = float.MaxValue;
        foreach (var mf in p.Parts)
            foreach (var v in originals[OrigName(mf.sharedMesh)].vertices)
            {
                var w = mf.transform.TransformPoint(v);
                float s = p.S(w);
                p.S0 = Mathf.Min(p.S0, s); p.S1 = Mathf.Max(p.S1, s);
                var side = new Vector3(w.x - p.C.x, 0f, w.z - p.C.z) - p.Dir * s;
                p.Half = Mathf.Max(p.Half, side.magnitude);
                p.Under0 = Mathf.Min(p.Under0, w.y - p.Slope * s);
            }
        p.Line = Profile(p.C, p.Dir, p.S0 - SmoothRadius, p.S1 + SmoothRadius, p.Half);
    }

    static void Bend(Piece p, Dictionary<string, Mesh> originals)
    {
        foreach (var mf in p.Parts)
        {
            var o = originals[OrigName(mf.sharedMesh)];
            // the rail bars are boxes with corners only at their two ends: cut them into short sections first, or the
            // bars stay straight between the ends and sink under a hump while the sleepers follow it
            var mesh = Subdivide(o, mf.transform, MaxEdge);
            var vs = mesh.vertices;
            for (int i = 0; i < vs.Length; i++)
            {
                var w = mf.transform.TransformPoint(vs[i]);
                w.y = p.New(w) + (w.y - p.Old(w));   // same height above the underside, on the new underside
                vs[i] = mf.transform.InverseTransformPoint(w);
            }
            mesh.vertices = vs;
            mesh.RecalculateNormals();
            if (o.tangents != null && o.tangents.Length > 0) mesh.RecalculateTangents();
            mesh.RecalculateBounds();
            string file = $"{MeshDir}/{Safe(o.name)}__{Safe(PathOf(mf.transform))}.asset";
            var old = AssetDatabase.LoadAssetAtPath<Mesh>(file);
            if (old) { Fill(old, mesh); Object.DestroyImmediate(mesh); mesh = old; EditorUtility.SetDirty(old); }   // write into the saved mesh
            else AssetDatabase.CreateAsset(mesh, file);
            mf.sharedMesh = mesh;
            var col = mf.GetComponent<MeshCollider>();
            if (col) col.sharedMesh = mesh;
        }
    }

    // longest-edge bisection until no edge (in world metres) is longer than maxLen. A split edge gets one shared
    // midpoint vertex, so faces that share an edge are cut at the same points and no cracks open when bent.
    static Mesh Subdivide(Mesh src, Transform t, float maxLen)
    {
        var pos = new List<Vector3>(src.vertices);
        var nrm = new List<Vector3>(src.normals);
        var col = new List<Color>(src.colors);
        var uvs = new List<List<Vector2>>();
        for (int c = 0; c < 4; c++) { var l = new List<Vector2>(); src.GetUVs(c, l); uvs.Add(l); }
        var mid = new Dictionary<long, int>();
        float Len(int a, int b) => (t.TransformPoint(pos[a]) - t.TransformPoint(pos[b])).magnitude;
        int Mid(int a, int b)
        {
            long key = a < b ? ((long)a << 32) | (uint)b : ((long)b << 32) | (uint)a;
            if (mid.TryGetValue(key, out int m)) return m;
            m = pos.Count;
            pos.Add((pos[a] + pos[b]) * 0.5f);
            if (nrm.Count > 0) nrm.Add((nrm[a] + nrm[b]).normalized);
            if (col.Count > 0) col.Add((col[a] + col[b]) * 0.5f);
            foreach (var l in uvs) if (l.Count > 0) l.Add((l[a] + l[b]) * 0.5f);
            mid[key] = m;
            return m;
        }
        var subs = new List<int[]>();
        for (int sm = 0; sm < src.subMeshCount; sm++)
        {
            var outTris = new List<int>();
            var work = new Stack<int[]>();
            var tri = src.GetTriangles(sm);
            for (int i = 0; i < tri.Length; i += 3) work.Push(new[] { tri[i], tri[i + 1], tri[i + 2] });
            while (work.Count > 0)
            {
                var w = work.Pop();
                float l0 = Len(w[0], w[1]), l1 = Len(w[1], w[2]), l2 = Len(w[2], w[0]);
                float lm = Mathf.Max(l0, Mathf.Max(l1, l2));
                if (lm <= maxLen || work.Count > 200000) { outTris.AddRange(w); continue; }
                // rotate so the longest edge is w0-w1, split it, keep the winding
                int a, b, c;
                if (lm == l0) { a = w[0]; b = w[1]; c = w[2]; } else if (lm == l1) { a = w[1]; b = w[2]; c = w[0]; } else { a = w[2]; b = w[0]; c = w[1]; }
                int m = Mid(a, b);
                work.Push(new[] { a, m, c });
                work.Push(new[] { m, b, c });
            }
            subs.Add(outTris.ToArray());
        }
        var mesh = new Mesh { indexFormat = pos.Count > 65000 ? UnityEngine.Rendering.IndexFormat.UInt32 : UnityEngine.Rendering.IndexFormat.UInt16 };
        mesh.SetVertices(pos);
        if (nrm.Count == pos.Count) mesh.SetNormals(nrm);
        if (col.Count == pos.Count) mesh.SetColors(col);
        for (int c = 0; c < 4; c++) if (uvs[c].Count == pos.Count) mesh.SetUVs(c, uvs[c]);
        mesh.subMeshCount = subs.Count;
        for (int i = 0; i < subs.Count; i++) mesh.SetTriangles(subs[i], i);
        return mesh;
    }

    // copy mesh data into an existing mesh asset (copying the asset over left the old mesh on screen before)
    static void Fill(Mesh to, Mesh from)
    {
        to.Clear();
        to.indexFormat = from.indexFormat;
        to.vertices = from.vertices;
        to.normals = from.normals;
        if (from.tangents.Length > 0) to.tangents = from.tangents;
        if (from.colors.Length > 0) to.colors = from.colors;
        var uv = new List<Vector2>();
        for (int c = 0; c < 4; c++) { uv.Clear(); from.GetUVs(c, uv); if (uv.Count > 0) to.SetUVs(c, uv); }
        to.subMeshCount = from.subMeshCount;
        for (int i = 0; i < from.subMeshCount; i++) to.SetTriangles(from.GetTriangles(i), i);
        to.RecalculateBounds();
    }

    [System.Serializable] class Pose { public string path; public Vector3 pos, drapedPos; public Quaternion rot, drapedRot; }
    [System.Serializable] class PoseList { public List<Pose> poses = new List<Pose>(); }

    static void Cars(List<Piece> pieces, Transform only)
    {
        if (pieces.Count == 0) return;
        var store = new PoseList();
        var text = System.IO.File.Exists(PoseFile) ? System.IO.File.ReadAllText(PoseFile) : null;
        if (!string.IsNullOrEmpty(text)) store = JsonUtility.FromJson<PoseList>(text) ?? new PoseList();
        var byPath = new Dictionary<string, Pose>();
        foreach (var q in store.poses) byPath[q.path] = q;

        foreach (var t in Object.FindObjectsByType<Transform>(FindObjectsInactive.Exclude))
        {
            bool isCar = false;
            foreach (var n in CarNames) if (t.name == n || t.name.StartsWith(n + " (")) isCar = true;
            if (!isCar || (only && !t.IsChildOf(only)) || !t.GetComponentInChildren<Renderer>()) continue;

            // back to the pose it had before the drape, unless it was moved by hand since
            string key = PathOf(t);
            if (byPath.TryGetValue(key, out var pose) && Close(t, pose.drapedPos, pose.drapedRot)) { t.position = pose.pos; t.rotation = pose.rot; }
            else { pose = new Pose { path = key }; byPath[key] = pose; }
            pose.pos = t.position; pose.rot = t.rotation;

            var b = Bounds(t);
            Piece near = Nearest(pieces, b.center);
            if (near == null || near.Dist(b.center) > CarReach) { byPath.Remove(key); continue; }
            // the car's length along the track: its wheels sit at 70 % of it
            float lo = float.MaxValue, hi = float.MinValue;
            foreach (var r in t.GetComponentsInChildren<Renderer>())
                for (int i = 0; i < 8; i++)
                {
                    var rb = r.bounds;
                    var c = new Vector3((i & 1) == 0 ? rb.min.x : rb.max.x, (i & 2) == 0 ? rb.min.y : rb.max.y, (i & 4) == 0 ? rb.min.z : rb.max.z);
                    float s = Vector3.Dot(new Vector3(c.x - b.center.x, 0f, c.z - b.center.z), near.Dir);
                    lo = Mathf.Min(lo, s); hi = Mathf.Max(hi, s);
                }
            float half = (hi - lo) / 2f * 0.7f;
            if (half < 0.5f) half = 0.5f;
            var front = b.center + near.Dir * half; var back = b.center - near.Dir * half;
            var pf = Nearest(pieces, front); var pb = Nearest(pieces, back);
            float oldF = pf.Old(front), oldB = pb.Old(back), newF = pf.New(front), newB = pb.New(back);
            float lift = ((newF + newB) - (oldF + oldB)) / 2f;
            float turn = (Mathf.Atan2(newF - newB, 2f * half) - Mathf.Atan2(oldF - oldB, 2f * half)) * Mathf.Rad2Deg;
            t.position += Vector3.up * lift;
            var pivot = new Vector3(b.center.x, (oldF + oldB) / 2f + lift, b.center.z);
            t.RotateAround(pivot, Vector3.Cross(near.Dir, Vector3.up), turn);   // raises the front when the track climbs
            pose.drapedPos = t.position; pose.drapedRot = t.rotation;
        }
        store.poses = new List<Pose>(byPath.Values);
        System.IO.File.WriteAllText(PoseFile, JsonUtility.ToJson(store, true));
        AssetDatabase.ImportAsset(PoseFile);
    }

    static bool Close(Transform t, Vector3 pos, Quaternion rot) => (t.position - pos).sqrMagnitude < 1e-4f && Quaternion.Angle(t.rotation, rot) < 0.05f;

    static Piece Nearest(List<Piece> pieces, Vector3 w)
    {
        Piece best = null; float bd = float.MaxValue;
        foreach (var p in pieces) { float d = p.Dist(w); if (d < bd) { bd = d; best = p; } }
        return best;
    }

    static string PathOf(Transform t)
    {
        string s = t.name;
        for (var p = t.parent; p; p = p.parent) s = p.name + "/" + s;
        return s;
    }

    // smoothed sand height along a line (s from s0 to s1 along dir through c), the highest sand within `half` of it
    class Line
    {
        public float Start, Step; public float[] H;
        public float At(float s)
        {
            float f = Mathf.Clamp((s - Start) / Step, 0f, H.Length - 1.001f);
            int i = (int)f;
            return Mathf.Lerp(H[i], H[i + 1], f - i);
        }
    }

    static Line Profile(Vector3 c, Vector3 dir, float s0, float s1, float half)
    {
        int n = Mathf.Max(2, Mathf.CeilToInt((s1 - s0) / DrapeStep) + 1);
        var side = Vector3.Cross(Vector3.up, dir);
        var raw = new float[n];
        for (int i = 0; i < n; i++)
        {
            float s = s0 + i * DrapeStep, top = float.MinValue;
            for (int j = -3; j <= 3; j++)
            {
                var w = c + dir * s + side * (half * j / 3f);
                top = Mathf.Max(top, Height(new Vector2(w.x, w.z)));
            }
            raw[i] = top;
        }
        // moving average, then lift wherever the track would bury itself deeper than BuryMax, then soften the lifts
        int k = Mathf.Max(1, Mathf.RoundToInt(SmoothRadius / DrapeStep));
        var h = Average(raw, k);
        for (int i = 0; i < n; i++) h[i] = Mathf.Max(h[i], raw[i] - BuryMax);
        h = Average(h, Mathf.Max(1, k / 3));
        for (int i = 0; i < n; i++) h[i] = Mathf.Max(h[i], raw[i] - BuryMax);
        return new Line { Start = s0, Step = DrapeStep, H = h };
    }

    static float[] Average(float[] a, int k)
    {
        var o = new float[a.Length];
        for (int i = 0; i < a.Length; i++)
        {
            float sum = 0f; int c = 0;
            for (int j = Mathf.Max(0, i - k); j <= Mathf.Min(a.Length - 1, i + k); j++) { sum += a[j]; c++; }
            o[i] = sum / c;
        }
        return o;
    }

    static string Safe(string s) => string.Join("_", s.Split(System.IO.Path.GetInvalidFileNameChars())).Replace(' ', '_');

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
