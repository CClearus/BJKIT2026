using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using BJKIT.BoardGame;

// A big cave in the back cliff behind the Dead Wood special (n06), with a dirt trail from the node to its mouth.
// Decoration only (not a board link). Tools > Board > Build Cave (rebuilds) / Remove Cave.
public static class CaveBuilder
{
    const string NodeId = "n06";
    const string RootName = "Big Cave (n06)";
    const float MouthWidth = 14f, MouthHeight = 11f;
    const string StoneModel = "Assets/Board/Cave/CaveStone.fbx";

    [MenuItem("Tools/Board/Build Cave")]
    public static void Build()
    {
        Remove();
        BoardNode node = null;
        foreach (var n in Object.FindObjectsByType<BoardNode>(FindObjectsSortMode.None)) if (n.id == NodeId) node = n;
        if (!node) { Debug.LogWarning("[Cave] node " + NodeId + " not found"); return; }
        var terrain = Terrain.activeTerrain;
        var np = node.transform.position;
        float ground = terrain ? terrain.SampleHeight(np) + terrain.transform.position.y : np.y;

        // cliff face: ray from the node toward -Z against temporary colliders on the cliffs (the low-poly meshes have too few vertices to sample)
        var temp = new System.Collections.Generic.List<MeshCollider>();
        foreach (var mf in Object.FindObjectsByType<MeshFilter>(FindObjectsSortMode.None))
            if ((mf.name.StartsWith("Cliff") || mf.name.StartsWith("Gliff")) && mf.sharedMesh && mf.gameObject.activeInHierarchy && !mf.GetComponent<Collider>())
            { var c = mf.gameObject.AddComponent<MeshCollider>(); c.sharedMesh = mf.sharedMesh; temp.Add(c); }
        Physics.SyncTransforms();
        // sample the whole width of the arch (it is ~28 m wide) at foot and head height: stand in front of the frontmost
        // bulge so no stone sinks into the cliff, and remember the deepest hit so the dark mouth fills the hollow behind
        float faceZ = float.NegativeInfinity, backZ = float.PositiveInfinity;
        for (float dx = -13f; dx <= 13f; dx += 1f)
            foreach (var h in new[] { 1f, 5f, 10f })
            {
                RaycastHit hit;
                if (!Physics.Raycast(new Vector3(np.x + dx, ground + h, np.z - 1f), Vector3.back, out hit, 150f)) continue;
                if (hit.point.z > faceZ) faceZ = hit.point.z;
                if (Mathf.Abs(dx) < MouthWidth * 0.5f && h < MouthHeight && hit.point.z < backZ) backZ = hit.point.z;
            }
        foreach (var c in temp) Object.DestroyImmediate(c);
        if (float.IsNegativeInfinity(faceZ)) { Debug.LogWarning("[Cave] no cliff found behind " + NodeId); return; }

        var dark = HardwareShopBuilder.Colour("Cave_Dark", new Color(0.02f, 0.015f, 0.01f), 0f);
        var timber = AssetDatabase.LoadAssetAtPath<Material>("Assets/Board/Mountain/Mine_Timber.mat");
        var glow = HardwareShopBuilder.Colour("Shop_Lamp", new Color(1f, 0.78f, 0.35f), 2.2f);

        var parent = GameObject.Find("Props");
        var root = new GameObject(RootName).transform;
        if (parent) root.SetParent(parent.transform, true);
        root.position = new Vector3(np.x, ground, faceZ);   // local +Z = toward the board
        var P = (System.Action<string, PrimitiveType, Vector3, Vector3, Vector3, Material>)((n, s, p, sc, e, mat) => HardwareShopBuilder.Part(n, root, s, p, sc, e, mat));

        // the mouth: black half-dome sunk into the rock
        float depth = faceZ - backZ + 2f;   // reach back to the deepest rock behind the opening
        P("Mouth", PrimitiveType.Sphere, new Vector3(0f, -0.2f, 1.2f - depth), new Vector3(MouthWidth, MouthHeight * 2f, depth * 2f), Vector3.zero, dark);

        // stone arch + flagstone floor, modelled in Blender (Assets/Board/Cave/CaveStone.fbx)
        var pebbles = new System.Collections.Generic.List<Mesh>();
        Material pebbleMat = null;
        var model = AssetDatabase.LoadAssetAtPath<GameObject>(StoneModel);
        if (model)
        {
            var stone = ((GameObject)PrefabUtility.InstantiatePrefab(model, root)).transform;
            PrefabUtility.UnpackPrefabInstance(stone.gameObject, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);
            stone.name = "Stone";
            stone.localPosition = Vector3.zero; stone.localRotation = Quaternion.identity;
            var mLight = HardwareShopBuilder.Colour("Cave_StoneLight", new Color(0.56f, 0.52f, 0.47f), 0f);
            var mDark = HardwareShopBuilder.Colour("Cave_StoneDark", new Color(0.36f, 0.33f, 0.3f), 0f);
            var mFloor = HardwareShopBuilder.Colour("Cave_StoneFloor", new Color(0.47f, 0.43f, 0.38f), 0f);
            foreach (var r in stone.GetComponentsInChildren<Renderer>())
                r.sharedMaterial = r.name.Contains("Dark") ? mDark : r.name.Contains("Floor") ? mFloor : mLight;
            // Pebble_* in the model are only shapes for the gravel scatter below
            foreach (var mf in stone.GetComponentsInChildren<MeshFilter>())
                if (mf.name.StartsWith("Pebble_")) { pebbles.Add(mf.sharedMesh); Object.DestroyImmediate(mf.gameObject); }
            pebbleMat = mFloor;
        }
        else Debug.LogWarning("[Cave] missing " + StoneModel);

        // two torches at the entrance, outside the arch
        foreach (var sx in new[] { -1f, 1f })
        {
            P("Torch post", PrimitiveType.Cylinder, new Vector3(sx * 9.5f, 1.4f, 5.5f), new Vector3(0.25f, 1.4f, 0.25f), Vector3.zero, timber);
            P("Torch cup", PrimitiveType.Cylinder, new Vector3(sx * 9.5f, 2.85f, 5.5f), new Vector3(0.55f, 0.12f, 0.55f), Vector3.zero, timber);
            P("Torch embers", PrimitiveType.Sphere, new Vector3(sx * 9.5f, 2.95f, 5.5f), new Vector3(0.4f, 0.15f, 0.4f), Vector3.zero, glow);
            Fire(root, new Vector3(sx * 9.5f, 3.0f, 5.5f));
        }

        // the trail is painted into the ground by TrailPainter along these points (node -> flagstones)
        float len = np.z - faceZ;
        for (int i = 0; i <= 6; i++)
        {
            float z = len - (len - 5f) * i / 6f;
            var pt = new GameObject("Trail point " + i).transform;
            pt.SetParent(root, false);
            pt.localPosition = new Vector3(Mathf.Sin(i * 1.3f) * 2.4f * (i > 0 && i < 6 ? 1f : 0f), 0f, z);
        }
        TrailPainter.Paint();

        // gravel: loose stones spilling from the flagstones down the trail, thinning out toward the node
        if (pebbles.Count > 0)
        {
            var pts = new System.Collections.Generic.List<Vector3>();
            pts.Add(new Vector3(0f, 0f, 1.5f));   // start inside the mouth
            for (int i = 6; i >= 0; i--) pts.Add(root.Find("Trail point " + i).localPosition);   // cave -> node
            float total = 0f; for (int i = 1; i < pts.Count; i++) total += Vector3.Distance(pts[i - 1], pts[i]);
            var gravel = new GameObject("Gravel").transform; gravel.SetParent(root, false);
            var rng = new System.Random(6);
            System.Func<float> R = () => (float)rng.NextDouble();
            float sAt = 0f;
            int count = 0;
            while (sAt < total - 3f)   // stop short of the node token
            {
                float f = sAt / total;                               // 0 at the cave, 1 at the node
                // position on the polyline at distance sAt
                float d = sAt; int k = 1;
                while (k < pts.Count - 1 && d > Vector3.Distance(pts[k - 1], pts[k])) { d -= Vector3.Distance(pts[k - 1], pts[k]); k++; }
                var a = pts[k - 1]; var b = pts[k]; var dir = (b - a).normalized;
                var side = new Vector3(dir.z, 0f, -dir.x);
                var p = a + dir * d + side * ((R() + R() - 1f) * Mathf.Lerp(4.5f, 1.3f, f));
                var g = new GameObject("Pebble");
                g.transform.SetParent(gravel, false);
                g.transform.localPosition = p + Vector3.up * 0.02f;
                g.transform.localRotation = Quaternion.Euler(0f, R() * 360f, 0f);
                g.transform.localScale = Vector3.one * Mathf.Lerp(1.4f, 0.6f, f) * Mathf.Lerp(0.6f, 1.2f, R());
                g.AddComponent<MeshFilter>().sharedMesh = pebbles[rng.Next(pebbles.Count)];
                var mr = g.AddComponent<MeshRenderer>(); mr.sharedMaterial = pebbleMat;
                mr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                sAt += Mathf.Lerp(0.05f, 0.5f, f) * Mathf.Lerp(0.6f, 1.4f, R());   // dense at the cave, sparse near the node
                count++;
            }
            // put each stone on the sand
            var terrainG = Terrain.activeTerrain;
            if (terrainG) foreach (Transform t in gravel) { var w = t.position; w.y = terrainG.SampleHeight(w) + terrainG.transform.position.y + 0.02f; t.position = w; }
        }

        EditorSceneManager.MarkSceneDirty(root.gameObject.scene);
        Debug.Log("[Cave] built at " + root.position);
    }

    // a torch flame: additive particles rising and fading yellow -> orange -> red -> smoke (plays in play mode / the web build)
    static void Fire(Transform parent, Vector3 pos)
    {
        var go = new GameObject("Torch fire");
        go.transform.SetParent(parent, false);
        go.transform.localPosition = pos;
        go.transform.rotation = Quaternion.Euler(-90f, 0f, 0f);   // cone points up
        var ps = go.AddComponent<ParticleSystem>();
        var main = ps.main;
        main.loop = true; main.playOnAwake = true; main.maxParticles = 80;
        main.startLifetime = new ParticleSystem.MinMaxCurve(0.6f, 1.1f);
        main.startSpeed = new ParticleSystem.MinMaxCurve(1.6f, 2.8f);
        main.startSize = new ParticleSystem.MinMaxCurve(1.1f, 1.8f);
        main.startRotation = new ParticleSystem.MinMaxCurve(0f, Mathf.PI * 2f);
        main.simulationSpace = ParticleSystemSimulationSpace.World;
        main.scalingMode = ParticleSystemScalingMode.Hierarchy;
        var em = ps.emission; em.rateOverTime = 45f;
        var sh = ps.shape; sh.shapeType = ParticleSystemShapeType.Cone; sh.angle = 6f; sh.radius = 0.25f;
        var col = ps.colorOverLifetime; col.enabled = true;
        var g = new Gradient();
        g.SetKeys(new[] { new GradientColorKey(new Color(1f, 0.95f, 0.6f), 0f), new GradientColorKey(new Color(1f, 0.55f, 0.1f), 0.3f), new GradientColorKey(new Color(0.85f, 0.15f, 0.05f), 0.7f), new GradientColorKey(new Color(0.25f, 0.2f, 0.2f), 1f) },
                  new[] { new GradientAlphaKey(0f, 0f), new GradientAlphaKey(1f, 0.1f), new GradientAlphaKey(0.7f, 0.5f), new GradientAlphaKey(0f, 1f) });
        col.color = g;
        var size = ps.sizeOverLifetime; size.enabled = true; size.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0f, 1f, 1f, 0.25f));
        var noise = ps.noise; noise.enabled = true; noise.strength = 0.4f; noise.frequency = 1.5f;
        go.GetComponent<ParticleSystemRenderer>().sharedMaterial = FireMaterial();
    }

    static Material FireMaterial()
    {
        const string path = "Assets/Board/Cave/Fire.mat";
        var m = AssetDatabase.LoadAssetAtPath<Material>(path);
        if (!m) { m = new Material(Shader.Find("Universal Render Pipeline/Particles/Unlit")); AssetDatabase.CreateAsset(m, path); }
        m.SetTexture("_BaseMap", AssetDatabase.GetBuiltinExtraResource<Texture2D>("Default-Particle.psd"));
        m.SetColor("_BaseColor", Color.white);
        // transparent + additive (URP: _Surface 1, _Blend 2)
        m.SetFloat("_Surface", 1f); m.SetFloat("_Blend", 2f);
        m.SetFloat("_SrcBlend", (float)UnityEngine.Rendering.BlendMode.SrcAlpha); m.SetFloat("_DstBlend", (float)UnityEngine.Rendering.BlendMode.One);
        m.SetFloat("_ZWrite", 0f);
        m.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
        m.renderQueue = (int)UnityEngine.Rendering.RenderQueue.Transparent;
        EditorUtility.SetDirty(m);
        return m;
    }

    [MenuItem("Tools/Board/Remove Cave")]
    public static void Remove()
    {
        var old = GameObject.Find(RootName);
        if (old) { Object.DestroyImmediate(old); TrailPainter.Paint(); EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene()); }
    }
}
