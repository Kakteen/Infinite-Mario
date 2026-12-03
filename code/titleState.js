/**
	Displays the title screen and menu.
	Code by Rob Kleffner, 2011
*/

Mario.TitleState = function() {
    this.drawManager = null;
    this.camera = null;
    this.logoY = null;
    this.bounce = null;
    this.font = null;
    this.startGuard = 0;
    this.canStart = false;
};

Mario.TitleState.prototype = new Enjine.GameState();

Mario.TitleState.prototype.Enter = function() {
    this.drawManager = new Enjine.DrawableManager();
    this.camera = new Enjine.Camera();

    var bgGenerator = new Mario.BackgroundGenerator(2048, 15, true, Mario.LevelType.Overground);
    var bgLayer0 = new Mario.BackgroundRenderer(bgGenerator.CreateLevel(), 320, 240, 2);
    bgGenerator.SetValues(2048, 15, false, Mario.LevelType.Overground);
    var bgLayer1 = new Mario.BackgroundRenderer(bgGenerator.CreateLevel(), 320, 240, 1);

    this.title = new Enjine.Sprite();
    this.title.Image = Enjine.Resources.Images["title"];
    this.title.X = 0, this.title.Y = 120;

    this.logo = new Enjine.Sprite();
    this.logo.Image = Enjine.Resources.Images["logo"];
    this.logo.X = 0, this.logo.Y = 0;

    this.font = Mario.SpriteCuts.CreateRedFont();
    this.font.Strings[0] = { String: "PRESS START OR TAP", X: 80, Y: 120 };

    this.logoY = 20;
    this.startGuard = 0.2;
    this.canStart = false;

    this.drawManager.Add(bgLayer0);
    this.drawManager.Add(bgLayer1);

    this.bounce = 0;

	Mario.GlobalMapState = new Mario.MapState();
	//set up the global main character variable
	Mario.MarioCharacter = new Mario.Character();
	Mario.MarioCharacter.Image = Enjine.Resources.Images["smallMario"];
    // Restore the last local checkpoint after the player object exists.
    if (Mario.LoadGame) Mario.LoadGame();

	Mario.PlayTitleMusic();
};

Mario.TitleState.prototype.Exit = function() {
    Mario.StopMusic();
	
    this.drawManager.Clear();
    delete this.drawManager;
    delete this.camera;
    delete this.font;
};

Mario.TitleState.prototype.Update = function(delta) {
    this.bounce += delta * 2;
    this.logoY = 20 + Math.sin(this.bounce) * 10;
    if (this.startGuard > 0) {
        this.startGuard -= delta;
    }

    // Keep the title background stationary so it cannot scroll past its generated edges.

    this.drawManager.Update(delta);
};

Mario.TitleState.prototype.Draw = function(context) {
    this.drawManager.Draw(context, this.camera);

    context.drawImage(Enjine.Resources.Images["title"], 0, 120);
    context.drawImage(Enjine.Resources.Images["logo"], 0, this.logoY);

    this.font.Draw(context, this.camera);
};

Mario.TitleState.prototype.CheckForChange = function(context) {
    var pressed = Enjine.KeyboardInput.IsActionDown(Enjine.Actions.Confirm) ||
        Enjine.KeyboardInput.IsActionDown(Enjine.Actions.Jump) ||
        Enjine.KeyboardInput.IsActionDown(Enjine.Actions.Action);
    if (this.startGuard <= 0) {
        if (!pressed) {
            this.canStart = true;
        } else if (this.canStart) {
            context.ChangeState(Mario.GlobalMapState);
        }
    }
};
