/* Local checkpoint saves for Infinite Mario.
 * Saves world-map progress and player stats. Loading resumes at the world map.
 */
Mario.SaveGame = function() {
    try {
        if (!Mario.GlobalMapState || !Mario.MarioCharacter) return false;
        var map = Mario.GlobalMapState;
        var player = Mario.MarioCharacter;
        var snapshot = {
            version: 1,
            savedAt: Date.now(),
            map: {
                level: map.Level,
                data: map.Data,
                worldNumber: map.WorldNumber,
                xMario: map.XMario,
                yMario: map.YMario,
                farthest: map.Farthest,
                xFarthestCap: map.XFarthestCap,
                yFarthestCap: map.YFarthestCap
            },
            player: {
                lives: player.Lives,
                coins: player.Coins,
                large: player.Large,
                fire: player.Fire,
                levelString: player.LevelString
            }
        };
        localStorage.setItem("infiniteMarioSaveV1", JSON.stringify(snapshot));
        return true;
    } catch (error) {
        console.warn("Could not save Mario progress:", error);
        return false;
    }
};

Mario.LoadGame = function() {
    try {
        var raw = localStorage.getItem("infiniteMarioSaveV1");
        if (!raw) return false;
        var snapshot = JSON.parse(raw);
        if (!snapshot || snapshot.version !== 1 || !snapshot.map || !snapshot.player ||
            !Array.isArray(snapshot.map.level) || !Array.isArray(snapshot.map.data)) return false;

        var map = Mario.GlobalMapState;
        var player = Mario.MarioCharacter;
        map.Level = snapshot.map.level;
        map.Data = snapshot.map.data;
        map.WorldNumber = snapshot.map.worldNumber;
        map.XMario = snapshot.map.xMario;
        map.YMario = snapshot.map.yMario;
        map.XMarioA = 0;
        map.YMarioA = 0;
        map.MoveTime = 0;
        map.Farthest = snapshot.map.farthest || 0;
        map.XFarthestCap = snapshot.map.xFarthestCap || 0;
        map.YFarthestCap = snapshot.map.yFarthestCap || 0;
        map.RenderStatic();

        player.Lives = snapshot.player.lives;
        player.Coins = snapshot.player.coins;
        player.SetLarge(!!snapshot.player.large, !!snapshot.player.fire);
        player.LevelString = snapshot.player.levelString || "none";
        return true;
    } catch (error) {
        console.warn("Could not load Mario progress:", error);
        return false;
    }
};
