let X = 1200;
let Y = 600
let config = {
    type: Phaser.AUTO,
    parent: 'game',
    dom: {
        createContainer: true
    },
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    width: X,
    height: Y,
    scene: {
        preload: preload,
        create: create
    }
};

let game = new Phaser.Game(config);
let current_scene = "p1";
let light_on = false;
let scene_left = "";
let scene_right = "";
let scene_up = "";
let scene_down = "";

function preload () {
    // UI
    this.load.html('input', '/game/assets/html/input.html');
    this.load.svg('circle', '/game/assets/svg/circle.svg');
    this.load.svg('rect', '/game/assets/svg/rect.svg');

    // Backgrounds
    this.load.image('p1', '/game/assets/background/p1.jpeg');
    this.load.image('p2', '/game/assets/background/p2.jpeg');
    this.load.image('dark', '/game/assets/background/dark.jpeg');
    this.load.image('light', '/game/assets/background/light.jpeg');
    
    // Audio
    this.load.audio('door_sound', ['/game/assets/audio/door.mp3']);
    this.load.audio('switch_sound', ['/game/assets/audio/switch.mp3']);
}

function create() {
    // Arrows
    this.left_arrow = this.add.image(70, Y-70, 'circle');
    arrowHover(this.left_arrow);
    this.left_arrow.on('pointerdown', left_arrow_click.bind(this));

    this.right_arrow = this.add.image(X-70, Y-70, 'circle');
    arrowHover(this.right_arrow);
    this.right_arrow.on('pointerdown', right_arrow_click.bind(this));
    
    this.up_arrow = this.add.image(X/2, 70, 'circle');
    arrowHover(this.up_arrow);
    this.up_arrow.on('pointerdown', up_arrow_click.bind(this));

    this.down_arrow = this.add.image(X/2, Y-150, 'circle');
    arrowHover(this.down_arrow);
    this.down_arrow.on('pointerdown', down_arrow_click.bind(this));

    // Code
    this.add.dom( X/2, Y - 50).createFromCache('input');
    document.getElementById('code_form').addEventListener('submit', codeSubmit);

    // Backgrounds
    this.backgrounds = {}
    this.backgrounds['p1'] = this.add.image(X/2, Y/2, 'p1').setDisplaySize(X, Y).setVisible(false).setDepth(-1);
    this.backgrounds['p2'] = this.add.image(X/2, Y/2, 'p2').setDisplaySize(X, Y).setVisible(false).setDepth(-1);
    this.backgrounds['dark'] = this.add.image(X/2, Y/2, 'dark').setDisplaySize(X, Y).setVisible(false).setDepth(-1);
    this.backgrounds['light'] = this.add.image(X/2, Y/2, 'light').setDisplaySize(X, Y).setVisible(false).setDepth(-1);

    // Objects
    this.hover_areas = {}
    this.hover_areas['knob'] = this.add.image(630, 165, 'rect').setDisplaySize(30, 30).setVisible(false);
    areaHover(this.hover_areas['knob']);
    this.hover_areas['knob'].on('pointerdown', () => {
        this.sound.play('door_sound');
        if (light_on) {
            switch_to_scene(this, "light");
        } else {
            switch_to_scene(this, "dark");
        }
    });
    
    
    this.hover_areas['switch'] = this.add.image(340, 145, 'rect').setDisplaySize(45, 105).setVisible(false);
    areaHover(this.hover_areas['switch']);
    this.hover_areas['switch'].on('pointerdown', () => {
        this.sound.play('switch_sound');
        light_on = !light_on;
        if (light_on) {
            switch_to_scene(this, "light");
        } else {
            switch_to_scene(this, "dark");
        }
    });

    // Audio
    this.sound.add('door_sound');
    this.sound.add('switch_sound');

    switch_to_scene(this, current_scene);
}

function switch_to_scene(phaser_scene, scene_name) {
    phaser_scene.left_arrow.setVisible(false);
    phaser_scene.right_arrow.setVisible(false);
    phaser_scene.up_arrow.setVisible(false);
    phaser_scene.down_arrow.setVisible(false);
    scene_left = "";
    scene_right = "";
    scene_up = "";
    scene_down = "";

    phaser_scene.backgrounds[current_scene].setVisible(false);
    phaser_scene.backgrounds[scene_name].setVisible(true);

    if (current_scene == "p1") {
        leave_p1(phaser_scene);
    }
    if (current_scene == "p2") {
        leave_p2(phaser_scene);
    }
    if (current_scene == "dark") {
        leave_dark(phaser_scene);
    }
    if (current_scene == "light") {
        leave_light(phaser_scene);
    }

    if (scene_name == "p1") {
        switch_to_p1(phaser_scene);
    }
    if (scene_name == "p2") {
        switch_to_p2(phaser_scene);
    }
    if (scene_name == "dark") {
        switch_to_dark(phaser_scene);
    }
    if (scene_name == "light") {
        switch_to_light(phaser_scene);
    }
    current_scene = scene_name;

    phaser_scene.left_arrow.setVisible(scene_left !== "");
    phaser_scene.right_arrow.setVisible(scene_right !== "");
    phaser_scene.up_arrow.setVisible(scene_up !== "");
    phaser_scene.down_arrow.setVisible(scene_down !== "");
}

function switch_to_p1(phaser_scene) {
    scene_right = "p2";
}

function leave_p1(phaser_scene) {}

function switch_to_p2(phaser_scene) {
    scene_left = "p1";

    phaser_scene.hover_areas['knob'].setVisible(true);
}

function leave_p2(phaser_scene) {
    phaser_scene.hover_areas['knob'].setVisible(false);
}

function switch_to_light(phaser_scene) {
    scene_down = "p2";
    phaser_scene.hover_areas['switch'].setVisible(true);
}

function leave_light(phaser_scene) {
    phaser_scene.hover_areas['switch'].setVisible(false);
}

function switch_to_dark(phaser_scene) {
    scene_down = "p2";
    phaser_scene.hover_areas['switch'].setVisible(true);
}

function leave_dark(phaser_scene) {
    phaser_scene.hover_areas['switch'].setVisible(false);
}

function arrowHover(arrow) {
    arrow.setInteractive({ useHandCursor: true });
    arrow.setAlpha(0.7);
    arrow.on('pointerover', () => {
        arrow.setAlpha(1)
    });
    arrow.on('pointerout', () => {
        arrow.setAlpha(0.7)
    });
}

function left_arrow_click() {
    if (scene_left) {
        switch_to_scene(this, scene_left);
    }
}

function right_arrow_click() {
    if (scene_right) {
        switch_to_scene(this, scene_right);
    }
}

function up_arrow_click() {
    if (scene_up) {
        switch_to_scene(this, scene_up);
    }
}

function down_arrow_click() {
    if (scene_down) {
        switch_to_scene(this, scene_down);
    }
}

function areaHover(area) {
    area.setInteractive({ useHandCursor: true });
    area.setAlpha(0.000001);
    //area.setAlpha(0.5);
    area.on('pointerover', () => {
        area.setAlpha(0.3)
    });
    area.on('pointerout', () => {
        area.setAlpha(0.000001)
    });
}

function codeSubmit(event) {
    alert("Wrong code: " + document.getElementById('code_input').value);
    event.preventDefault();
}

