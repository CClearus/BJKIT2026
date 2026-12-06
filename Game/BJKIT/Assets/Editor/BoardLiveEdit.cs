using System.Collections.Generic;
using System.Linq;
using BJKIT.BoardGame;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

// Edit the board in the Scene view and everything follows by itself (edit mode only):
//  - drag a node: its lines follow and it sticks to the ground (Board.liveEdit, already there)
//  - duplicate a node (Ctrl+D): the copy gets a new id and starts with no links
//  - add / remove a link in the Inspector (Links list): the other side is kept in step (the removal wins when it was linked before)
//  - delete a node: lines to it are dropped
//  - change a node's type or label: the token is redrawn
//  - the scene's save also exports data/board.json (BoardAutoExport), which the camp server re-reads
// Plus quick tools under Tools > Board: Add Node (Ctrl+Shift+N), Link / Unlink two selected nodes (Ctrl+Shift+L), Insert Node On Link.
[InitializeOnLoad]
public static class BoardLiveEdit
{
    static string lastSig = "";
    static double nextCheck;
    static Dictionary<BoardNode, HashSet<BoardNode>> prev = new Dictionary<BoardNode, HashSet<BoardNode>>();

    static BoardLiveEdit() { EditorApplication.update += Tick; }

    static void Tick()
    {
        if (Application.isPlaying || EditorApplication.timeSinceStartup < nextCheck) return;
        nextCheck = EditorApplication.timeSinceStartup + 0.4;
        var board = Object.FindAnyObjectByType<Board>();
        if (!board) return;
        var sig = Signature(board);
        if (sig == lastSig) return;
        bool first = lastSig == "";
        lastSig = sig;
        if (first) { Remember(board); return; }   // just opened: take the scene as it is
        Sanitize(board);
        board.RebuildVisuals();
        EditorSceneManager.MarkSceneDirty(board.gameObject.scene);
        Remember(board);
        lastSig = Signature(board);
    }

    // what matters for the graph (not positions: Board.liveEdit handles those)
    static string Signature(Board b)
    {
        var sb = new System.Text.StringBuilder();
        foreach (var n in b.Nodes)
        {
            sb.Append(n.GetHashCode()).Append('|').Append(n.id).Append('|').Append((int)n.type).Append('|').Append(n.label).Append('|');
            foreach (var l in n.links) sb.Append(l ? l.GetHashCode() : 0).Append(',');
            sb.Append('|');
            foreach (var l in n.railLinks) sb.Append(l ? l.GetHashCode() : 0).Append(',');
            sb.Append(';');
        }
        return sb.ToString();
    }

    static void Remember(Board b)
    {
        prev = b.Nodes.ToDictionary(n => n, n => new HashSet<BoardNode>(n.links.Where(l => l)));
    }

    public static void Sanitize(Board board)
    {
        var nodes = board.Nodes.ToList();
        var referenced = new HashSet<BoardNode>(nodes.SelectMany(n => n.links).Where(l => l));
        // 1. empty or repeated ids: the copy (the one nothing links to) gets a fresh id and no links
        int max = nodes.Select(n => IdNumber(n.id)).DefaultIfEmpty(0).Max();
        foreach (var group in nodes.GroupBy(n => n.id ?? ""))
        {
            var list = group.ToList();
            if (group.Key != "" && list.Count == 1) continue;
            var keep = group.Key == "" ? null : list.FirstOrDefault(referenced.Contains) ?? list[0];
            foreach (var n in list.Where(n => n != keep))
            {
                bool isCopy = group.Key != "";
                n.id = "n" + (++max).ToString("00");
                if (isCopy) { n.links.Clear(); n.railLinks.Clear(); }
            }
        }
        // 2. lines to nodes that were deleted (or to nothing), to itself, or listed twice
        foreach (var n in nodes)
        {
            n.links = n.links.Where(l => l && l != n).Distinct().ToList();
            n.railLinks = n.railLinks.Where(l => l && l != n).Distinct().ToList();
        }
        // 3. both sides agree: a line only one side has is an edit; it was linked before = removed, else = added
        foreach (var a in nodes)
            foreach (var b in a.links.ToList())
            {
                if (b.links.Contains(a)) continue;
                bool wasLinked = prev.TryGetValue(a, out var was) && was.Contains(b);
                if (wasLinked) a.links.Remove(b); else b.links.Add(a);
            }
        foreach (var a in nodes)
            foreach (var b in a.railLinks.ToList())
                if (!b.railLinks.Contains(a)) b.railLinks.Add(a);
        // 4. names in the hierarchy
        foreach (var n in nodes)
            n.name = n.id + " " + n.type + (string.IsNullOrEmpty(n.label) ? "" : " (" + n.label + ")");
        if (board.startNode == null) board.startNode = nodes.FirstOrDefault(n => n.type == NodeType.Start);
        foreach (var n in nodes) EditorUtility.SetDirty(n);
    }

    static int IdNumber(string id)
    {
        int v;
        return !string.IsNullOrEmpty(id) && id.Length > 1 && int.TryParse(id.Substring(1), out v) ? v : 0;
    }

    // ---------------------------------------------------------------- tools

    static Board Need()
    {
        var b = Object.FindAnyObjectByType<Board>();
        if (!b) Debug.LogWarning("[Board] No Board in the scene.");
        return b;
    }

    [MenuItem("Tools/Board/Add Node %#n")]
    public static void AddNode()
    {
        var board = Need(); if (!board) return;
        var parent = board.Nodes.Select(n => n.transform.parent).FirstOrDefault() ?? board.transform;
        var from = Selection.activeGameObject ? Selection.activeGameObject.GetComponent<BoardNode>() : null;
        // where: in front of the Scene view camera on the ground; next to the selected node when the view is unavailable
        Vector3 pos = from ? from.transform.position + new Vector3(10f, 0f, 0f) : board.transform.position;
        var view = SceneView.lastActiveSceneView;
        if (view)
        {
            var ray = new Ray(view.camera.transform.position, view.camera.transform.forward);
            float y = from ? from.transform.position.y : 4f;
            if (new Plane(Vector3.up, new Vector3(0, y, 0)).Raycast(ray, out float dist) && dist < 400f) pos = ray.GetPoint(dist);
        }
        int max = board.Nodes.Select(n => IdNumber(n.id)).DefaultIfEmpty(0).Max() + 1;
        var go = new GameObject("n" + max.ToString("00"));
        Undo.RegisterCreatedObjectUndo(go, "Add board node");
        go.transform.SetParent(parent, false);
        go.transform.position = pos;
        var node = go.AddComponent<BoardNode>();
        node.id = "n" + max.ToString("00");
        if (from) Board.Link(from, node);
        Selection.activeGameObject = go;   // the watcher names it, snaps it, draws its line and token
    }

    [MenuItem("Tools/Board/Link or Unlink Two Selected Nodes %#l")]
    public static void ToggleLink()
    {
        var sel = Selection.gameObjects.Select(g => g.GetComponent<BoardNode>()).Where(n => n).ToList();
        if (sel.Count != 2) { Debug.LogWarning("[Board] Select exactly two nodes (Ctrl+click in the Hierarchy or Scene)."); return; }
        Undo.RecordObjects(new Object[] { sel[0], sel[1] }, "Link nodes");
        if (sel[0].links.Contains(sel[1])) { sel[0].links.Remove(sel[1]); sel[1].links.Remove(sel[0]); }
        else Board.Link(sel[0], sel[1]);
    }

    [MenuItem("Tools/Board/Insert Node On Link")]
    public static void InsertOnLink()
    {
        var board = Need(); if (!board) return;
        var sel = Selection.gameObjects.Select(g => g.GetComponent<BoardNode>()).Where(n => n).ToList();
        if (sel.Count != 2 || !sel[0].links.Contains(sel[1])) { Debug.LogWarning("[Board] Select two nodes that are linked."); return; }
        var a = sel[0]; var b = sel[1];
        int max = board.Nodes.Select(n => IdNumber(n.id)).DefaultIfEmpty(0).Max() + 1;
        var go = new GameObject("n" + max.ToString("00"));
        Undo.RegisterCreatedObjectUndo(go, "Insert board node");
        go.transform.SetParent(a.transform.parent, false);
        go.transform.position = (a.transform.position + b.transform.position) / 2f;
        var node = go.AddComponent<BoardNode>(); node.id = "n" + max.ToString("00");
        Undo.RecordObjects(new Object[] { a, b }, "Insert board node");
        a.links.Remove(b); b.links.Remove(a);
        Board.Link(a, node); Board.Link(node, b);
        Selection.activeGameObject = go;
    }
}
