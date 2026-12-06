using UnityEditor;
using UnityEngine;

// Tools -> Board -> Build Pyramids / Remove Pyramids.
// Two big plain pyramids in the bottom-left corner (south of the bottom path, around the dead tree), faced with a generated
// yellow brick wall (albedo + normal map, bricks the same size on both). Edit Sites and run it again: it replaces the old ones.
public static class PyramidBuilder
{
    const string Folder = "Assets/Board/Pyramid";
    const string Root = "Pyramids";
    const float TileMeters = 12.8f;   // one texture tile = 4 bricks across, 8 rows (a brick is 3.2 x 1.6 m)

    // x, z (world), base width, height, yaw in degrees
    static readonly float[][] Sites =
    {
        new[] { 122f, 98f, 22f, 15f, 10f },
        new[] {  98f, 104f, 15f, 10f, -8f },
    };

    [MenuItem("Tools/Board/Build Pyramids")]
    public static void Build()
    {
        Remove();
        if (!AssetDatabase.IsValidFolder(Folder)) AssetDatabase.CreateFolder("Assets/Board", "Pyramid");
        var mat = MakeMaterial();

        var props = GameObject.Find("Props");
        var root = new GameObject(Root);
        if (props) root.transform.SetParent(props.transform, false);
        var terrain = Terrain.activeTerrain;
        for (int i = 0; i < Sites.Length; i++)
        {
            var s = Sites[i];
            var mesh = MakeMesh(s[2], s[3]);
            AssetDatabase.CreateAsset(mesh, Folder + "/Pyramid" + (i + 1) + ".asset");
            var go = new GameObject("Pyramid " + (i + 1));
            go.transform.SetParent(root.transform, false);
            float y = terrain ? terrain.SampleHeight(new Vector3(s[0], 0, s[1])) + terrain.transform.position.y : 4f;
            go.transform.position = new Vector3(s[0], y - 0.3f, s[1]);   // sunk a little so no gap shows on the dunes
            go.transform.rotation = Quaternion.Euler(0, s[4], 0);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            go.AddComponent<MeshRenderer>().sharedMaterial = mat;
        }
        AssetDatabase.SaveAssets();
        UnityEditor.SceneManagement.EditorSceneManager.MarkSceneDirty(UnityEngine.SceneManagement.SceneManager.GetActiveScene());
    }

    [MenuItem("Tools/Board/Remove Pyramids")]
    public static void Remove()
    {
        var old = GameObject.Find(Root);
        if (old) Object.DestroyImmediate(old);
    }

    // Four flat triangles. UVs are in metres (plane of each face), so bricks come out the same size on every pyramid.
    static Mesh MakeMesh(float baseW, float height)
    {
        float h = baseW / 2f, slant = Mathf.Sqrt(height * height + h * h);
        var corner = new[] { new Vector3(-h, 0, -h), new Vector3(h, 0, -h), new Vector3(h, 0, h), new Vector3(-h, 0, h) };
        var apex = new Vector3(0, height, 0);
        var v = new System.Collections.Generic.List<Vector3>(); var uv = new System.Collections.Generic.List<Vector2>(); var t = new System.Collections.Generic.List<int>();
        for (int c = 0; c < 4; c++)
        {
            int i0 = v.Count, n = (c + 1) % 4;
            v.AddRange(new[] { corner[c], corner[n], apex });
            uv.AddRange(new[] { new Vector2(0, 0), new Vector2(baseW / TileMeters, 0), new Vector2(baseW / 2f / TileMeters, slant / TileMeters) });
            t.AddRange(new[] { i0, i0 + 2, i0 + 1 });   // clockwise seen from outside
        }
        var m = new Mesh { name = "Pyramid" };
        m.SetVertices(v); m.SetUVs(0, uv); m.SetTriangles(t, 0);
        m.RecalculateNormals(); m.RecalculateTangents(); m.RecalculateBounds();
        return m;
    }

    // ---------------------------------------------------------------- brick texture
    static Material MakeMaterial()
    {
        const int Size = 512, Rows = 8, PerRow = 4, Gap = 4;
        var rnd = new System.Random(11);
        var tint = new float[Rows, PerRow + 1];
        for (int r = 0; r < Rows; r++) for (int b = 0; b <= PerRow; b++) tint[r, b] = 1f + ((float)rnd.NextDouble() - 0.5f) * 0.20f;
        var height = new float[Size, Size];
        var col = new Color[Size * Size];
        Color brick = new Color(0.95f, 0.81f, 0.47f), mortar = new Color(0.70f, 0.56f, 0.33f);
        int rowH = Size / Rows, brickW = Size / PerRow;
        for (int y = 0; y < Size; y++)
            for (int x = 0; x < Size; x++)
            {
                int r = y / rowH, off = (r % 2) * (brickW / 2);
                int bx = (x + off) % Size, b = bx / brickW;
                int lx = bx % brickW, ly = y % rowH;
                int edge = Mathf.Min(Mathf.Min(lx, brickW - 1 - lx), Mathf.Min(ly, rowH - 1 - ly));
                float grain = ((float)rnd.NextDouble() - 0.5f) * 0.07f;
                if (edge < Gap) { col[y * Size + x] = mortar * (1f + grain); height[x, y] = 0f; }
                else
                {
                    float bevel = Mathf.Clamp01((edge - Gap) / 5f);          // soft rounded edge
                    float shade = tint[r, b] * (0.93f + 0.07f * bevel) + grain;
                    col[y * Size + x] = brick * shade;
                    height[x, y] = 0.35f + 0.65f * bevel;
                }
            }
        var albedo = new Texture2D(Size, Size, TextureFormat.RGBA32, true);
        for (int i = 0; i < col.Length; i++) col[i].a = 1f;
        albedo.SetPixels(col); albedo.Apply();
        var nrm = new Color[Size * Size];
        for (int y = 0; y < Size; y++)
            for (int x = 0; x < Size; x++)
            {
                float dx = height[(x + 1) % Size, y] - height[(x + Size - 1) % Size, y], dy = height[x, (y + 1) % Size] - height[x, (y + Size - 1) % Size];
                var n = new Vector3(-dx * 2.2f, -dy * 2.2f, 1f).normalized;
                nrm[y * Size + x] = new Color(n.x * .5f + .5f, n.y * .5f + .5f, n.z * .5f + .5f, 1f);
            }
        var normalTex = new Texture2D(Size, Size, TextureFormat.RGBA32, true); normalTex.SetPixels(nrm); normalTex.Apply();
        string pa = Folder + "/Brick_Albedo.png", pn = Folder + "/Brick_Normal.png";
        System.IO.File.WriteAllBytes(pa, albedo.EncodeToPNG()); System.IO.File.WriteAllBytes(pn, normalTex.EncodeToPNG());
        AssetDatabase.ImportAsset(pa); AssetDatabase.ImportAsset(pn);
        foreach (var p in new[] { pa, pn })
        {
            var imp = (TextureImporter)AssetImporter.GetAtPath(p);
            imp.wrapMode = TextureWrapMode.Repeat; imp.anisoLevel = 8; imp.mipmapEnabled = true;
            if (p == pn) imp.textureType = TextureImporterType.NormalMap;
            imp.SaveAndReimport();
        }
        var mat = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Pyramid_Brick.mat");
        if (!mat) { mat = new Material(Shader.Find("Universal Render Pipeline/Lit")); AssetDatabase.CreateAsset(mat, Folder + "/Pyramid_Brick.mat"); }
        mat.SetTexture("_BaseMap", AssetDatabase.LoadAssetAtPath<Texture2D>(pa));
        mat.SetTexture("_BumpMap", AssetDatabase.LoadAssetAtPath<Texture2D>(pn)); mat.EnableKeyword("_NORMALMAP");
        mat.SetColor("_BaseColor", Color.white); mat.SetFloat("_Smoothness", 0.08f); mat.SetFloat("_BumpScale", 1f);
        EditorUtility.SetDirty(mat);
        return mat;
    }
}
