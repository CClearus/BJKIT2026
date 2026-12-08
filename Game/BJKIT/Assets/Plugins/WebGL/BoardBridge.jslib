// Calls into the camp website (public/index.html) from the Unity web build.
mergeInto(LibraryManager.library, {
  // The board is really on screen ("Made with Unity" splash faded out): the page hides its GIF loading screen.
  BoardPageReady: function () {
    if (typeof window !== 'undefined' && window.BoardPage && window.BoardPage.ready) window.BoardPage.ready();
  },
  // BoardTeams (Scripts/Board/BoardTeams.cs): the team cards are ready for SetTeams.
  BoardTeamsReady: function () {
    if (typeof window !== 'undefined' && window.BoardPage && window.BoardPage.teamsReady) window.BoardPage.teamsReady();
  },
  // A walking team is at a junction: choices = "n12:↖,n31:→" ('' once one has been picked).
  BoardTeamChoices: function (id, choices, left) {
    if (typeof window !== 'undefined' && window.BoardPage && window.BoardPage.teamChoices)
      window.BoardPage.teamChoices(UTF8ToString(id), UTF8ToString(choices), left);
  },
  // A walking team crossed a shop: the page opens the shop, then calls BoardTeams.Resume('') to walk on.
  BoardTeamPassed: function (id, node, left) {
    if (typeof window !== 'undefined' && window.BoardPage && window.BoardPage.teamPassed)
      window.BoardPage.teamPassed(UTF8ToString(id), UTF8ToString(node), left);
  },
  // A team card finished its walk: tell the page so it saves the new place on the server.
  BoardTeamMoved: function (id, node, from, roll) {
    if (typeof window !== 'undefined' && window.BoardPage && window.BoardPage.teamMoved)
      window.BoardPage.teamMoved(UTF8ToString(id), UTF8ToString(node), UTF8ToString(from), roll);
  },
});
