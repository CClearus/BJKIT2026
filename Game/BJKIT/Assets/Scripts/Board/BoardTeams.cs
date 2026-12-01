using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.Scripting;

namespace BJKIT.BoardGame
{
    /// The team cards on the board. Every clan has Team A and Team B; both start on the same node.
    /// Created at runtime (no scene object needed) under the name "BoardTeams", which is the SendMessage target:
    ///
    ///   boardGame.SendMessage('BoardTeams', 'SetTeams', JSON.stringify({ focus: 'khrutha-a', teams: [
    ///       { id: 'khrutha-a', label: 'A', color: '#E5675A', node: 'n53', from: '' }, ... ] }));
    ///   boardGame.SendMessage('BoardTeams', 'RollTeam', 'khrutha-a');    // roll + walk, camera follows
    ///   boardGame.SendMessage('BoardTeams', 'FocusTeam', 'khrutha-b');   // camera follows this team
    ///   boardGame.SendMessage('BoardTeams', 'ShowAll', '');              // camera back to the whole board
    ///
    /// Unity tells the page back (Plugins/WebGL/BoardBridge.jslib → window.BoardPage):
    ///   teamsReady()                          the component is ready to get SetTeams
    ///   teamMoved(id, node, from, roll)       a walk has finished: the page saves it on the server
    public class BoardTeams : MonoBehaviour
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void BoardTeamsReady();
        [DllImport("__Internal")] static extern void BoardTeamMoved(string id, string node, string from, int roll);
#else
        static void BoardTeamsReady() { }
        static void BoardTeamMoved(string id, string node, string from, int roll) { Debug.Log($"[BoardTeams] {id} -> {node} (from {from}, rolled {roll})"); }
#endif

        [Serializable] class TeamData { public string id, label, color, node, from; }
        [Serializable] class TeamList { public string focus; public TeamData[] teams; }

        class Team
        {
            public string id, label;
            public BoardNode node, from;
            public Transform root, card, focus;
            public Vector3 basePos, offset;
            public float phase;
            public bool moving;
        }

        [Header("Look")]
        public float cardHeight = 7.5f;          // m, the standing card
        public float baseSize = 2.4f;            // m, the disc under it
        [Tooltip("Gap between two teams standing on the same node (m).")]
        public float sharedSpacing = 2.6f;

        [Header("Walking")]
        public float stepTime = 0.5f;            // seconds per node
        public float hop = 1.6f;                 // m, jump height between nodes

        Board board;
        BoardCameraFit cameraFit;
        readonly Dictionary<string, Team> teams = new Dictionary<string, Team>();
        bool busy;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Init()
        {
            if (!FindAnyObjectByType<Board>()) return;
            new GameObject("BoardTeams").AddComponent<BoardTeams>();   // keep this name: the page's SendMessage target
        }

        void Start()
        {
            board = FindAnyObjectByType<Board>();
            cameraFit = FindAnyObjectByType<BoardCameraFit>();
            BoardTeamsReady();
#if UNITY_EDITOR
            StartCoroutine(DemoSetup());
#endif
        }

        // ---------------- calls from the page ----------------

        [Preserve]
        public void SetTeams(string json)
        {
            if (!board) board = FindAnyObjectByType<Board>();
            if (!board) return;
            TeamList list;
            try { list = JsonUtility.FromJson<TeamList>(json); }
            catch (Exception e) { Debug.LogWarning("[BoardTeams] bad SetTeams json: " + e.Message); return; }
            if (list == null || list.teams == null) return;
            foreach (var d in list.teams)
            {
                var node = board.Find(d.node);
                if (!node) node = board.startNode;
                if (!node) continue;
                if (!teams.TryGetValue(d.id, out var t))
                {
                    t = Build(d);
                    teams[d.id] = t;
                }
                if (t.moving) continue;
                t.node = node;
                t.from = string.IsNullOrEmpty(d.from) ? null : board.Find(d.from);
                t.basePos = Ground(node);
                t.offset = Vector3.zero;
                t.root.position = t.basePos;
            }
            if (!string.IsNullOrEmpty(list.focus)) FocusTeam(list.focus);
        }

        [Preserve]
        public void FocusTeam(string id)
        {
            if (!cameraFit) cameraFit = FindAnyObjectByType<BoardCameraFit>();
            if (cameraFit && teams.TryGetValue(id, out var t)) cameraFit.Follow(t.focus);
        }

        [Preserve]
        public void ShowAll(string unused)
        {
            if (!cameraFit) cameraFit = FindAnyObjectByType<BoardCameraFit>();
            if (cameraFit) cameraFit.ShowAll();
        }

        /// Roll the board's die for this team and walk it (a random one of the legal routes). The camera follows.
        [Preserve]
        public void RollTeam(string id)
        {
            if (busy || !board || !teams.TryGetValue(id, out var t) || !t.node) return;
            int roll = board.RollDie();
            var paths = board.Paths(t.node, t.from, roll).Where(p => p.Count > 0).ToList();
            if (paths.Count == 0) return;
            var path = paths[UnityEngine.Random.Range(0, paths.Count)];
            FocusTeam(id);
            StartCoroutine(Walk(t, path, roll));
        }

        // ---------------- walking ----------------

        IEnumerator Walk(Team t, List<BoardNode> path, int roll)
        {
            busy = true;
            t.moving = true;
            t.offset = Vector3.zero;
            var previous = t.node;
            foreach (var next in path)
            {
                Vector3 a = t.basePos, b = Ground(next);
                for (float k = 0f; k < 1f; k += Time.deltaTime / stepTime)
                {
                    float e = k * k * (3f - 2f * k);
                    Vector3 p = Vector3.Lerp(a, b, e);
                    p.y = Mathf.Max(p.y, GroundY(p) + 0.7f) + Mathf.Sin(k * Mathf.PI) * hop;
                    t.basePos = p;
                    t.root.position = p;
                    yield return null;
                }
                t.basePos = b;
                t.root.position = b;
                t.from = previous;
                t.node = next;
                previous = next;
            }
            t.moving = false;
            busy = false;
            BoardTeamMoved(t.id, t.node.id, t.from ? t.from.id : "", roll);
        }

        // ---------------- look ----------------

        float GroundY(Vector3 p)
        {
            var terrain = Terrain.activeTerrain;
            return terrain ? terrain.SampleHeight(p) + terrain.transform.position.y : p.y;
        }

        Vector3 Ground(BoardNode n) => n.transform.position + Vector3.up * 0.7f;

        Team Build(TeamData d)
        {
            Color col;
            if (!ColorUtility.TryParseHtmlString(d.color, out col)) col = new Color(0.9f, 0.4f, 0.35f);
            var t = new Team { id = d.id, label = string.IsNullOrEmpty(d.label) ? "?" : d.label, phase = teams.Count * 1.7f };

            var root = new GameObject("Team " + d.id).transform;
            root.SetParent(transform, false);
            t.root = root;

            // the disc on the node (the board's token shader, so it matches the look)
            var disc = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(disc.GetComponent<Collider>());
            disc.transform.SetParent(root, false);
            disc.transform.localScale = new Vector3(baseSize, 0.18f, baseSize);
            var mr = disc.GetComponent<MeshRenderer>();
            var src = board.normalMat;
            if (src)
            {
                var m = new Material(src);
                if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", col);
                if (m.HasProperty("_RimColor")) m.SetColor("_RimColor", Color.white);
                mr.sharedMaterial = m;
            }
            mr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;

            // the standing team card (a sprite that always faces the camera)
            var cardGo = new GameObject("Card");
            cardGo.transform.SetParent(root, false);
            cardGo.transform.localPosition = new Vector3(0f, 0.3f, 0f);
            var tex = CardTexture(t.label, col);
            var sprite = Sprite.Create(tex, new Rect(0, 0, tex.width, tex.height), new Vector2(0.5f, 0f), tex.height / cardHeight);
            var sr = cardGo.AddComponent<SpriteRenderer>();
            sr.sprite = sprite;
            sr.sortingOrder = 100;
            t.card = cardGo.transform;

            var focusGo = new GameObject("Focus");
            focusGo.transform.SetParent(root, false);
            focusGo.transform.localPosition = new Vector3(0f, cardHeight * 0.45f, 0f);
            t.focus = focusGo.transform;
            return t;
        }

        void LateUpdate()
        {
            var cam = Camera.main;
            Vector3 right = Vector3.right, face = Vector3.forward;
            if (cam)
            {
                right = Vector3.ProjectOnPlane(cam.transform.right, Vector3.up).normalized;
                face = Vector3.ProjectOnPlane(cam.transform.forward, Vector3.up).normalized;
            }

            // teams standing on the same node stand side by side instead of inside each other
            foreach (var group in teams.Values.Where(x => !x.moving && x.node).GroupBy(x => x.node))
            {
                var list = group.OrderBy(x => x.id, StringComparer.Ordinal).ToList();
                for (int i = 0; i < list.Count; i++)
                {
                    Vector3 want = right * ((i - (list.Count - 1) * 0.5f) * sharedSpacing);   // first one on the left of the screen
                    list[i].offset = Vector3.Lerp(list[i].offset, want, 1f - Mathf.Exp(-6f * Time.deltaTime));
                }
            }
            foreach (var t in teams.Values)
            {
                if (!t.moving) t.root.position = t.basePos + t.offset;
                t.card.localPosition = new Vector3(0f, 0.3f + 0.12f * Mathf.Sin(Time.time * 2f + t.phase), 0f);
                if (face.sqrMagnitude > 0.01f) t.card.rotation = Quaternion.LookRotation(face);
            }
        }

        // ---------------- card picture (drawn in code: no assets) ----------------

        static readonly Dictionary<char, string[]> Font = new Dictionary<char, string[]>
        {
            { 'A', new[] { ".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#" } },
            { 'B', new[] { "####.", "#...#", "#...#", "####.", "#...#", "#...#", "####." } },
        };

        static Texture2D CardTexture(string label, Color fill)
        {
            const int W = 96, H = 128, R = 14, Border = 5;
            var tex = new Texture2D(W, H, TextureFormat.RGBA32, false);
            tex.filterMode = FilterMode.Bilinear;
            tex.wrapMode = TextureWrapMode.Clamp;
            var px = new Color32[W * H];
            Color dark = Color.Lerp(fill, Color.black, 0.35f);
            for (int y = 0; y < H; y++)
                for (int x = 0; x < W; x++)
                {
                    float d = RoundedBoxDistance(x + 0.5f, y + 0.5f, W, H, R);   // < 0 inside
                    Color c;
                    if (d > 0.5f) c = new Color(1f, 1f, 1f, 0f);
                    else if (d > -Border) c = Color.white;
                    else c = Color.Lerp(dark, fill, Mathf.Clamp01(0.35f + (y / (float)H) * 0.9f));   // lighter towards the top
                    if (d > -0.5f && d <= 0.5f) c.a = Mathf.Clamp01(0.5f - d);                       // soft edge
                    px[y * W + x] = c;
                }
            char ch = char.ToUpperInvariant(label[0]);
            string[] glyph;
            Font.TryGetValue(ch, out glyph);
            int s = 10, gw = 5 * s, gh = 7 * s, ox = (W - gw) / 2, oy = (H - gh) / 2;
            for (int gy = 0; gy < 7; gy++)
                for (int gx = 0; gx < 5; gx++)
                {
                    bool on = glyph == null || glyph[gy][gx] == '#';
                    if (!on) continue;
                    for (int dy = 0; dy < s; dy++)
                        for (int dx = 0; dx < s; dx++)
                        {
                            int x = ox + gx * s + dx, y = oy + (6 - gy) * s + dy;   // row 0 of the glyph is the top
                            px[y * W + x] = new Color32(255, 255, 255, 255);
                        }
                }
            tex.SetPixels32(px);
            tex.Apply(false, true);
            return tex;
        }

        static float RoundedBoxDistance(float x, float y, float w, float h, float r)
        {
            float qx = Mathf.Abs(x - w * 0.5f) - (w * 0.5f - r);
            float qy = Mathf.Abs(y - h * 0.5f) - (h * 0.5f - r);
            return Mathf.Min(Mathf.Max(qx, qy), 0f) + new Vector2(Mathf.Max(qx, 0f), Mathf.Max(qy, 0f)).magnitude - r;
        }

#if UNITY_EDITOR
        // Editor Play mode has no website: a few buttons and a demo pair of teams so it can be tried there.
        IEnumerator DemoSetup()
        {
            yield return new WaitForSeconds(1f);
            if (teams.Count == 0 && board && board.startNode)
            {
                string s = board.startNode.id;
                SetTeams("{\"focus\":\"demo-a\",\"teams\":[{\"id\":\"demo-a\",\"label\":\"A\",\"color\":\"#E5675A\",\"node\":\"" + s +
                         "\"},{\"id\":\"demo-b\",\"label\":\"B\",\"color\":\"#4C8DF6\",\"node\":\"" + s + "\"}]}");
            }
        }

        void OnGUI()
        {
            if (teams.Count == 0) return;
            GUILayout.BeginArea(new Rect(10, 10, 160, 260));
            foreach (var t in teams.Values)
            {
                if (GUILayout.Button("Roll " + t.id)) RollTeam(t.id);
                if (GUILayout.Button("Follow " + t.id)) FocusTeam(t.id);
            }
            if (GUILayout.Button("Show all")) ShowAll("");
            GUILayout.EndArea();
        }
#endif
    }
}
