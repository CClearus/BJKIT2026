using BJKIT.BoardGame;
using UnityEditor;
using UnityEngine;

// Every time the scene is saved, the board graph is exported to data/board.json (same as Tools > Board > Export board.json),
// so moving, adding, removing or re-typing nodes in the editor reaches the camp server by itself: it re-reads the file when it changes.
public class BoardAutoExport : AssetModificationProcessor
{
    static string[] OnWillSaveAssets(string[] paths)
    {
        try
        {
            if (Application.isPlaying) return paths;
            foreach (var p in paths)
                if (p.EndsWith(".unity") && Object.FindAnyObjectByType<Board>()) { BoardSketchBuilder.Export(); break; }
        }
        catch (System.Exception e) { Debug.LogWarning("[Board] Auto export failed: " + e.Message); }
        return paths;
    }
}
