const X = 1366;
const Y = 768;

const BACKGROUNDS_PATH = '/game/assets/background/';
const AUDIO_PATH = '/game/assets/audio/';

function bg_image(scene_id) {
    return scene_id + '_bg';
}

function bg_url(scene) {
    return BACKGROUNDS_PATH + scene.background;
}

function audio_url(file_name) {
    return AUDIO_PATH + file_name;
}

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
        create: create,
        //update: update  // MARKING MODE
    }
};

let game = new Phaser.Game(config);

function preload() {
    this.objects = {};
    this.ui = {};
    this.backgrounds = {};
    this.scenes = {};
    this.audio = {};
    this.audio_urls = {};
    this.procedures = {};
    this.game_state = {};
    this.game_state.current_scene = null;
    this.game_state.background_music = null;
    this.game_state.variables = {};
    this.game_state.loaded_stages = {};
    this.game_state.visited_scenes = {};
    this.game_state.next_actions = null;  // Temporary storage of the actions after a blocking message or delay
    this.game_state.next_alternatives = null;  // Temporary storage for alternative actions
    this.game_state.correct_codes = {};

    load_general_ui(this);
}

function load_general_ui(phaser_scene) {
    phaser_scene.load.html('input', '/game/assets/html/input.html');
    phaser_scene.load.svg('left_arrow', '/game/assets/svg/left_arrow.svg');
    phaser_scene.load.svg('right_arrow', '/game/assets/svg/right_arrow.svg');
    phaser_scene.load.svg('rect', '/game/assets/svg/rect.svg');
    phaser_scene.load.svg('loading', '/game/assets/svg/gear.svg');
    phaser_scene.load.html('message', '/game/assets/html/message.html');
    phaser_scene.load.html('blocking_message', '/game/assets/html/blocking_message.html');
    phaser_scene.load.html('alternative_message', '/game/assets/html/alternative_message.html');
    phaser_scene.load.audio('wrong_code', ['/game/assets/audio/wrong_code.mp3', '/game/assets/audio/wrong_code.ogg']);
}

function create() {
    create_general_ui(this);
    load_initial_stage(this);

    //create_object_marking(this);  // MARKING MODE
}

function create_object_marking(phaser_scene) {
    debug_text = phaser_scene.add.text(10, 10, '', { fill: '#00ff00', font: '32px' }).setDepth(1);
    marking_x_start = 0;
    marking_y_start = 0;
    marking_x_stop = 0;
    marking_y_stop = 0;
    marking_rect = phaser_scene.add.rectangle(1, 1, 1, 1, 0x00ff00, 0.5);
    marking_key_m = phaser_scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.CTRL);
    marking_key_m.on('down', function (event) {
        var pointer = phaser_scene.input.activePointer;
        marking_x_start = pointer.worldX;
        marking_y_start = pointer.worldY;
    });
    marking_key_m.on('up', function (event) {
        var pointer = phaser_scene.input.activePointer;
        marking_x_stop = pointer.worldX;
        marking_y_stop = pointer.worldY;
        const x = (marking_x_stop + marking_x_start) / 2 / X;
        const y = (marking_y_stop + marking_y_start) / 2 / Y;
        const w = Math.abs(marking_x_stop - marking_x_start) / X;
        const h = Math.abs(marking_y_stop - marking_y_start) / Y;
        var text = '"x": ' + x.toFixed(4) + ',\n"y": ' + y.toFixed(4) + ',\n"width": ' + w.toFixed(4) + ',\n"height": ' + h.toFixed(4);
        alert(text);
    });
}

function update()  // MARKING MODE
{
    if (marking_key_m.isDown) {
        var pointer = this.input.activePointer;
        marking_x_stop = pointer.worldX;
        marking_y_stop = pointer.worldY;

        const x = (marking_x_stop + marking_x_start) / 2;
        const y = (marking_y_stop + marking_y_start) / 2;
        const w = Math.abs(marking_x_stop - marking_x_start);
        const h = Math.abs(marking_y_stop - marking_y_start);

        marking_rect.setX(x);
        marking_rect.setY(y);
        marking_rect.setDisplaySize(w, h);
    }
}

function load_initial_stage(phaser_scene) {
    process_code(phaser_scene, 'start', 'start');
}

function create_general_ui(phaser_scene) {
    create_arrow(phaser_scene, 0.0583 * X, 0.5 * Y, 'left', 'left_arrow');
    create_arrow(phaser_scene, 0.9417 * X, 0.5 * Y, 'right', 'right_arrow');

    create_code_input(phaser_scene);
    create_message_box(phaser_scene);
    create_blocking_message_box(phaser_scene);
    create_alternative_message_box(phaser_scene);

    create_fade_rectangle(phaser_scene);
    create_loading_indicator(phaser_scene);
}

function create_arrow(phaser_scene, x, y, name, image_id) {
    phaser_scene.objects[name] = phaser_scene.add.image(x, y, image_id);
    phaser_scene.objects[name].object_type = 'arrow';
    const arrow_size = 0.0833 * X;
    phaser_scene.objects[name].setDisplaySize(arrow_size, arrow_size);
    arrow_hover(phaser_scene.objects[name]);
    phaser_scene.objects[name].on('pointerdown', (pointer, localX, localY, event) => {
        object_clicked(phaser_scene, name);
        event.stopPropagation();
    });
    phaser_scene.objects[name].setVisible(false);
}

function arrow_hover(arrow) {
    arrow.setInteractive({ useHandCursor: true });
    arrow.setAlpha(0.7);
    arrow.on('pointerover', () => {
        arrow.setAlpha(1)
    });
    arrow.on('pointerout', () => {
        arrow.setAlpha(0.7)
    });
}

function create_code_input(phaser_scene) {
    phaser_scene.ui['input'] = phaser_scene.add.dom(0.5 * X, 0.9167 * Y).createFromCache('input').setDepth(100);
    document.getElementById('code_form').addEventListener('submit', submit_code.bind(phaser_scene));
    document.getElementById('hint1').addEventListener('click', show_hint.bind(null, phaser_scene, 0));
    document.getElementById('hint2').addEventListener('click', show_hint.bind(null, phaser_scene, 1));
    document.getElementById('hint3').addEventListener('click', show_hint.bind(null, phaser_scene, 2));
    phaser_scene.ui['input'].setAlpha(0.6);
    phaser_scene.ui['input'].setVisible(false);

}

function create_message_box(phaser_scene) {
    phaser_scene.ui['message'] = phaser_scene.add.dom(0.5 * X, 0.5 * Y).createFromCache('message');
    const message_box = phaser_scene.ui['message'];

    style_message_box(phaser_scene.ui['message']);
}

function style_message_box(message_box) {
    var message_box_style = message_box.node.style;
    message_box_style.width = (0.8 * X) + 'px';
    message_box.setDepth(100);
    message_box.setVisible(false);
}

function show_text(phaser_scene, message, audio_key) {
    const message_box = phaser_scene.ui['message'];
    document.getElementById('message').innerHTML = message;
    message_box.node.style.display = 'block';
    if (audio_key) {
        add_message_audio(message_box.node, phaser_scene.audio_urls[audio_key]);
    }
    message_box.updateSize();
    message_box.setVisible(true);

    set_interactive_objects_visibility(phaser_scene, false, false);

    phaser_scene.input.on('pointerdown', () => {
        hide_message(phaser_scene);
    });
}

function hide_message(phaser_scene) {
    stop_message_audio_if_needed(phaser_scene.ui['message'].node);
    phaser_scene.ui['message'].setVisible(false);
    phaser_scene.input.removeListener('pointerdown');

    set_interactive_objects_visibility(phaser_scene, true, false);
}

function hide_message_if_open(phaser_scene) {
    if (phaser_scene.ui['message'].visible) {
        hide_message(phaser_scene);
    }
}

function create_blocking_message_box(phaser_scene) {
    phaser_scene.ui['blocking_message'] = phaser_scene.add.dom(0.5 * X, 0.5 * Y).createFromCache('blocking_message');
    style_message_box(phaser_scene.ui['blocking_message']);
    document.getElementById('continue_button').addEventListener('pointerdown', (event) => {
        event.preventDefault();
        continue_button_pressed(phaser_scene);
    });
}

function create_alternative_message_box(phaser_scene) {
    phaser_scene.ui['alternative_message'] = phaser_scene.add.dom(0.5 * X, 0.5 * Y).createFromCache('alternative_message');
    style_message_box(phaser_scene.ui['alternative_message']);
    document.getElementById('alternative0_button').addEventListener('pointerdown', (event) => {
        event.preventDefault();
        alternative_button_pressed(phaser_scene, 0);
    });
    document.getElementById('alternative1_button').addEventListener('pointerdown', (event) => {
        event.preventDefault();
        alternative_button_pressed(phaser_scene, 1);
    });
}

function show_blocking_text(phaser_scene, message, next_actions, audio_key) {
    const message_box = phaser_scene.ui['blocking_message'];
    document.getElementById('blocking_message').innerHTML = message;
    message_box.node.style.display = 'block';
    if (audio_key) {
        add_message_audio(message_box.node, phaser_scene.audio_urls[audio_key]);
    }
    message_box.updateSize();
    message_box.setVisible(true);

    set_interactive_objects_visibility(phaser_scene, false)
    set_code_input_elements_disabled(true);

    phaser_scene.game_state.next_actions = next_actions;
}

function show_alternative(phaser_scene, message, alternatives, audio_key) {
    const message_box = phaser_scene.ui['alternative_message'];
    document.getElementById('alternative_message').innerHTML = message;
    message_box.node.style.display = 'block';
    if (audio_key) {
        add_message_audio(message_box.node, phaser_scene.audio_urls[audio_key]);
    }
    message_box.updateSize();
    message_box.setVisible(true);

    set_interactive_objects_visibility(phaser_scene, false)
    set_code_input_elements_disabled(true);

    document.getElementById('alternative0_button').innerHTML = alternatives[0].caption;
    document.getElementById('alternative1_button').innerHTML = alternatives[1].caption;

    phaser_scene.game_state.next_alternatives = [alternatives[0].actions, alternatives[1].actions];
}

function continue_button_pressed(phaser_scene) {
    stop_message_audio_if_needed(phaser_scene.ui['blocking_message'].node);
    phaser_scene.ui['blocking_message'].setVisible(false);

    show_current_interactive_elements(phaser_scene);

    process_next_actions(phaser_scene);
}

function alternative_button_pressed(phaser_scene, chosen_alternative) {
    stop_message_audio_if_needed(phaser_scene.ui['alternative_message'].node);
    phaser_scene.ui['alternative_message'].setVisible(false);

    show_current_interactive_elements(phaser_scene);

    phaser_scene.game_state.next_actions = phaser_scene.game_state.next_alternatives[chosen_alternative];
    phaser_scene.game_state.next_alternatives = null;
    process_next_actions(phaser_scene);
}

function process_next_actions(phaser_scene) {
    const next_actions = phaser_scene.game_state.next_actions;
    phaser_scene.game_state.next_actions = null;
    process_actions(phaser_scene, next_actions);
}

function add_message_audio(message_box_div, audio_urls) {
    let audio = message_box_div.getElementsByTagName('audio')[0];
    audio.style.display = '';
    for (let i = 0; i < audio_urls.length; i++) {
        let source = document.createElement('source');
        const url = audio_urls[i];
        source.src = url;
        const file_extension = url.split('.').pop();
        if (file_extension == 'mp3') {
            source.type = 'audio/mpeg';
        }
        if (file_extension == 'ogg') {
            source.type = 'audio/ogg';
        }
        audio.appendChild(source);
    }
    audio.load();
}

function stop_message_audio_if_needed(message_box_div) {
    let audio = message_box_div.getElementsByTagName('audio')[0];
    if (audio.style.display != 'none') {
        audio.pause();
        while (audio.firstChild) {
            audio.removeChild(audio.firstChild);
        }
        audio.style.display = 'none';
    }
}

function create_fade_rectangle(phaser_scene) {
    phaser_scene.ui['fade_rectangle'] = phaser_scene.add.rectangle(0, 0, X, Y, 0xffff00).setAlpha(0).setOrigin(0, 0).setDepth(10);
}

function create_loading_indicator(phaser_scene) {
    const loading_size = 0.0833 * X;
    phaser_scene.ui['loading'] = phaser_scene.add.image(X / 2, Y / 2, 'loading')
        .setDepth(1000)
        .setDisplaySize(loading_size, loading_size)
        .setAlpha(0.7)
        .setVisible(false);

    phaser_scene.tweens.add({
        targets: phaser_scene.ui['loading'],
        angle: 360,
        duration: 5000,
        loop: -1
    });
}

function submit_code(event) {
    event.preventDefault();
    const code = document.getElementById('code_input').value;

    const cur_scene_id = this.game_state.current_scene;
    const current_puzzle = this.scenes[cur_scene_id].puzzle;

    process_code(this, current_puzzle, code);
}

function process_code(phaser_scene, puzzle, code) {
    hide_message_if_open(phaser_scene)
    let xhttp = new XMLHttpRequest();

    xhttp.onreadystatechange = function () {
        if (this.readyState === 4 && this.status === 200) {
            const new_stage = JSON.parse(this.responseText);
            if (new_stage.id in phaser_scene.game_state.loaded_stages) {
                show_text(phaser_scene, "Nichts passiert.");
            } else {
                phaser_scene.game_state.correct_codes[puzzle] = code;
                if (phaser_scene.game_state.current_scene !== null &&
                    'puzzle' in phaser_scene.scenes[phaser_scene.game_state.current_scene]) {
                    show_code_input(phaser_scene);
                }
                load_stage(phaser_scene, new_stage);
            }
        } else if (this.readyState === 4 && this.status === 404) {
            const scene = phaser_scene.scenes[phaser_scene.game_state.current_scene];
            document.getElementById('code_input').value = '';
            phaser_scene.sound.play('wrong_code');
            if ('wrong_code_actions' in scene) {
                process_actions(phaser_scene, scene.wrong_code_actions);
            } else {
                show_text(phaser_scene, "Falscher Code. Versuch's weiter!");
            }
        }
    }

    xhttp.open("GET", "/api/v1/enter_code?puzzle=" + puzzle + "&code=" + encodeURIComponent(code), true);
    xhttp.setRequestHeader("Content-type", "application/x-www-form-urlencoded");
    xhttp.send();
}

function show_hint(phaser_scene, hint_number) {
    hide_message_if_open(phaser_scene);
    const current_puzzle = phaser_scene.scenes[phaser_scene.game_state.current_scene].puzzle;

    let xhttp = new XMLHttpRequest();

    xhttp.onreadystatechange = function () {
        if (this.readyState === 4 && this.status === 200) {
            const response = JSON.parse(this.responseText);
            show_text(phaser_scene, response.hint);
        }
    }

    xhttp.open("GET", "/api/v1/get_hint?puzzle=" + current_puzzle + "&n=" + hint_number, true);
    xhttp.setRequestHeader("Content-type", "application/x-www-form-urlencoded");
    xhttp.send();
}

function load_stage(phaser_scene, stage) {
    phaser_scene.ui.loading.setVisible(true);
    phaser_scene.game_state.loaded_stages[stage.id] = true;
    if (stage.scenes.length > 0 || 'audio' in stage) {
        preload_stage(phaser_scene, stage);
        phaser_scene.load.start();
        phaser_scene.load.once('complete', create_stage.bind(null, phaser_scene, stage));
    } else {
        create_stage(phaser_scene, stage);
    }
}

function preload_stage(phaser_scene, stage) {
    preload_scene_backgrounds(phaser_scene, stage);
    preload_audio(phaser_scene, stage);
}

function preload_scene_backgrounds(phaser_scene, stage) {
    if ('scenes' in stage) {
        for (let i = 0; i < stage.scenes.length; i++) {
            const scene = stage.scenes[i];
            phaser_scene.load.image(bg_image(scene.id), bg_url(scene));
        }
    }
}

function preload_audio(phaser_scene, stage) {
    if ('audio' in stage) {
        for (audio_key in stage.audio) {
            if (!(audio_key in phaser_scene.audio_urls)) {
                let audio_urls = stage.audio[audio_key].map(file_name => audio_url(file_name))
                phaser_scene.load.audio(audio_key, audio_urls);
                phaser_scene.audio_urls[audio_key] = audio_urls;
            }
        }
    }
}

function create_stage(phaser_scene, stage) {
    create_variables(phaser_scene, stage);
    create_objects(phaser_scene, stage);
    create_scenes(phaser_scene, stage);
    create_audio(phaser_scene, stage);
    create_procedures(phaser_scene, stage);

    phaser_scene.ui.loading.setVisible(false);

    if ('load_actions' in stage) {
        process_actions(phaser_scene, stage.load_actions);
    }
}

function create_variables(phaser_scene, stage) {
    let variables = gather_variable_names(stage);
    for (let i = 0; i < variables.length; i++) {
        let variable = variables[i];
        if (!(variable in phaser_scene.game_state.variables)) {
            phaser_scene.game_state.variables[variable] = false;
        }
    }
}

function gather_variable_names(stage) {
    let variables = [];
    let actions = [];
    if ('load_actions' in stage) {
        for (let i = 0; i < stage.load_actions.length; i++) {
            actions.push(stage.load_actions[i]);
        }
    }
    for (let i = 0; i < stage.scenes.length; i++) {
        let scene = stage.scenes[i];
        if ('interactive' in scene) {
            for (const obj in scene.interactive) {
                let interaction_actions = scene.interactive[obj];
                for (let j = 0; j < interaction_actions.length; j++) {
                    actions.push(interaction_actions[j]);
                }
            }
        }
        if ('procedures' in scene) {
            for (const obj in scene.procedures) {
                let procedure_actions = scene.procedures[obj];
                for (let j = 0; j < procedure_actions.length; j++) {
                    actions.push(procedure_actions[j]);
                }
            }
        }
        if ('first_entry_actions' in scene) {
            for (let j = 0; j < scene.first_entry_actions.length; j++) {
                actions.push(scene.first_entry_actions[j]);
            }
        }
        if ('entry_actions' in scene) {
            for (let j = 0; j < scene.entry_actions.length; j++) {
                actions.push(scene.entry_actions[j]);
            }
        }
        if ('wrong_code_actions' in scene) {
            for (let j = 0; j < scene.wrong_code_actions.length; j++) {
                actions.push(scene.wrong_code_actions[j]);
            }
        }
    }

    for (let i = 0; i < actions.length; i++) {
        let action = actions[i];
        if ('variable' in action) {
            variables.push(action.variable);
        }
        if ('guard' in action) {
            variables.push.apply(variables, gather_guard_variable_names(action.guard));
        }
    }
    return variables;
}

function gather_guard_variable_names(guard) {
    let variables = [];
    if ('variable' in guard) {
        variables.push(guard.variable);
    }
    if ('and' in guard) {
        for (let i = 0; i < guard.and.length; i++) {
            variables.push.apply(variables, gather_guard_variable_names(guard.and[i]));
        }
    }
    return variables;
}

function create_objects(phaser_scene, stage) {
    let objects = gather_objects(stage);
    for (let i = 0; i < objects.length; i++) {
        create_object(phaser_scene, objects[i]);
    }
}

function gather_objects(stage) {
    let objects = [];
    for (let i = 0; i < stage.scenes.length; i++) {
        let scene = stage.scenes[i];
        if ('objects' in scene) {
            for (let j = 0; j < scene.objects.length; j++) {
                objects.push(scene.objects[j]);
            }
        }
    }
    return objects;
}

function create_object(phaser_scene, object) {
    var phaser_object = phaser_scene.add.image(object.x * X, object.y * Y, 'rect');
    phaser_scene.objects[object.id] = phaser_object;
    phaser_object.setDisplaySize(object.width * X, object.height * Y);

    phaser_object.setInteractive({ useHandCursor: true });
    phaser_object.setAlpha(0.000001);

    phaser_scene.objects[object.id].on('pointerdown', (pointer, localX, localY, event) => {
        object_clicked(phaser_scene, object.id);
        event.stopPropagation();
    });
    phaser_scene.objects[object.id].setVisible(false);
}

function create_scenes(phaser_scene, stage) {
    for (let i = 0; i < stage.scenes.length; i++) {
        let scene = stage.scenes[i];
        if ('interactive_inherit' in scene) {
            const base_scene = phaser_scene.scenes[scene.interactive_inherit];
            scene.interactive = merge_dictionaries(base_scene.interactive, scene.interactive);
        }
        phaser_scene.scenes[scene.id] = scene;

        phaser_scene.backgrounds[scene.id] = phaser_scene.add.image(0, 0, bg_image(scene.id))
            .setOrigin(0, 0)
            .setDisplaySize(X, Y)
            .setVisible(false)
            .setDepth(-1);
    }
}

function create_audio(phaser_scene, stage) {
    if ('audio' in stage) {
        for (audio_key in stage.audio) {
            if (!(audio_key in phaser_scene.audio)) {
                phaser_scene.audio[audio_key] = phaser_scene.sound.add(audio_key);
            }
        }
    }
}

function create_procedures(phaser_scene, stage) {
    for (let i = 0; i < stage.scenes.length; i++) {
        let scene = stage.scenes[i];
        if ('procedures' in scene) {
            for (const obj in scene.procedures) {
                phaser_scene.procedures[obj] = scene.procedures[obj];
            }
        }
    }
}

function check_guard(game_state, guard) {
    var result;
    if ('and' in guard) {
        for (let i = 0; i < guard.and.length; i++) {
            result = check_guard(game_state, guard.and[i]);
            if (result === false) {
                break;
            }
        }
    }
    else if (guard.type === 'variable') {
        result = game_state.variables[guard.variable] === guard.value;
    }
    else if (guard.type === 'puzzle_solved') {
        result = guard.puzzle in game_state.correct_codes;
    }
    else if (guard.type === 'scene_visited') {
        result = guard.scene in game_state.visited_scenes;
    }
    else if (guard.type === 'stage_loaded') {
        result = guard.stage in game_state.loaded_stages;
    }

    if (guard.not) {
        result = !result;
    }
    return result;
}

function process_actions(phaser_scene, actions) {
    for (let i = 0; i < actions.length; i++) {
        process_action(phaser_scene, actions[i]);
    }
}

function process_action(phaser_scene, action) {
    if ('guard' in action && !check_guard(phaser_scene.game_state, action.guard)) {
        return;
    }
    if (action.type === 'go_to_scene') {
        change_scene(phaser_scene, action.scene);
    }
    else if (action.type === 'show_text') {
        show_text(phaser_scene, action.text, action.audio);
    }
    else if (action.type === 'set_variable') {
        phaser_scene.game_state.variables[action.variable] = action.value;
    }
    else if (action.type === 'increment_variable') {
        let old_value = phaser_scene.game_state.variables[action.variable];
        let increment = 'increment' in action ? action.increment : 1;
        phaser_scene.game_state.variables[action.variable] = old_value + increment;
    }
    else if (action.type === 'blocking_text') {
        show_blocking_text(phaser_scene, action.text, action.next, action.audio);
    }
    else if (action.type === 'alternative') {
        show_alternative(phaser_scene, action.text, action.alternatives, action.audio);
    }
    else if (action.type === 'background_fade_tween') {
        background_fade_tween(phaser_scene, action.tween, action.color);
    }
    else if (action.type === 'enter_code') {
        process_code(phaser_scene, action.puzzle, action.code);
    }
    else if (action.type === 'set_background_music') {
        set_background_music(phaser_scene, action.audio, action.audio_config);
    }
    else if (action.type === 'background_music_tween') {
        background_music_tween(phaser_scene, action);
    }
    else if (action.type === 'play_audio') {
        play_audio(phaser_scene, action.audio, action.audio_config);
    }
    else if (action.type === 'stop_audio') {
        stop_audio(phaser_scene, action.audio);
    }
    else if (action.type === 'hide_interactive_elements') {
        hide_current_interactive_elements(phaser_scene);
    }
    else if (action.type === 'delayed_actions') {
        delayed_actions(phaser_scene, action.delay, action.next);
    }
    else if (action.type === 'grouped_actions') {
        process_actions(phaser_scene, action.next);
    }
    else if (action.type === 'run_procedure') {
        process_actions(phaser_scene, phaser_scene.procedures[action.procedure]);
    }
    else if (action.type === 'redirect') {
        window.location.replace(action.url);
    }
}

function delayed_actions(phaser_scene, delay, next_actions) {
    phaser_scene.game_state.next_actions = next_actions;
    setTimeout(process_next_actions, delay, phaser_scene);
}

function change_scene(phaser_scene, new_scene_id) {
    if (phaser_scene.game_state.current_scene !== null) {
        leave_current_scene(phaser_scene);
    }
    enter_scene(phaser_scene, new_scene_id);
}

function leave_current_scene(phaser_scene) {
    hide_current_interactive_elements(phaser_scene);
    const cur_scene_id = phaser_scene.game_state.current_scene;
    phaser_scene.backgrounds[cur_scene_id].setVisible(false);
    phaser_scene.game_state.current_scene = null;
}

function set_interactive_objects_visibility(phaser_scene, visibility, apply_to_arrows = true) {
    const scene = phaser_scene.scenes[phaser_scene.game_state.current_scene];
    if ('interactive' in scene) {
        for (const obj_name in scene.interactive) {
            const obj = phaser_scene.objects[obj_name];
            const interactions = scene.interactive[obj_name];
            if (!visibility || check_active_interaction(phaser_scene, interactions)) {
                if (obj.object_type !== 'arrow' || apply_to_arrows) {
                    obj.setVisible(visibility);
                }
            }
        }
    }
}

function hide_current_interactive_elements(phaser_scene) {
    const scene = phaser_scene.scenes[phaser_scene.game_state.current_scene];
    set_interactive_objects_visibility(phaser_scene, false)
    if ('puzzle' in scene) {
        phaser_scene.ui['input'].setVisible(false);
    }
}

function show_current_interactive_elements(phaser_scene) {
    const scene = phaser_scene.scenes[phaser_scene.game_state.current_scene];
    set_interactive_objects_visibility(phaser_scene, true)
    if ('puzzle' in scene) {
        show_code_input(phaser_scene);
    }
}

function show_code_input(phaser_scene) {
    const scene = phaser_scene.scenes[phaser_scene.game_state.current_scene];
    const puzzle = scene.puzzle;

    let code_input = document.getElementById('code_input');
    code_input.hidden = scene['hide_code_input'];

    phaser_scene.ui['input'].node.style.display = 'block';
    phaser_scene.ui['input'].updateSize();
    phaser_scene.ui['input'].setVisible(true);

    if (puzzle in phaser_scene.game_state.correct_codes) {
        set_code_input_elements_disabled(true);
        code_input.value = phaser_scene.game_state.correct_codes[puzzle];
    } else if (!current_puzzle_unlocked(phaser_scene)) {
        set_code_input_elements_disabled(true);
        if (scene['puzzle_depends_on'].length == 1) {
            code_input.value = "Löse erst das andere Rätsel";
        } else {
            code_input.value = "Löse erst die anderen Rätsel";
        }
    } else {
        set_code_input_elements_disabled(false);
        code_input.value = '';
    }
}

function set_code_input_elements_disabled(value) {
    let input_elements = document.getElementsByClassName("code_input_element");
    for (let i = 0; i < input_elements.length; i++) {
        input_elements[i].disabled = value;
    }
}

function current_puzzle_unlocked(phaser_scene) {
    const scene = phaser_scene.scenes[phaser_scene.game_state.current_scene];
    if ('puzzle_depends_on' in scene) {
        const needed_solutions = scene['puzzle_depends_on'];
        for (let i = 0; i < needed_solutions.length; i++) {
            if (!(needed_solutions[i] in phaser_scene.game_state.correct_codes)) {
                return false;
            }
        }
    }
    return true;
}

function enter_scene(phaser_scene, new_scene_id) {
    phaser_scene.game_state.current_scene = new_scene_id;
    phaser_scene.backgrounds[new_scene_id].setVisible(true);

    const first_entry = !(new_scene_id in phaser_scene.game_state.visited_scenes);
    if (first_entry) {
        phaser_scene.game_state.visited_scenes[new_scene_id] = true;
    }

    show_current_interactive_elements(phaser_scene);

    const scene = phaser_scene.scenes[new_scene_id];
    if (first_entry && 'first_entry_actions' in scene) {
        process_actions(phaser_scene, scene.first_entry_actions);
    }
    if ('entry_actions' in scene) {
        process_actions(phaser_scene, scene.entry_actions);
    }
}

function clear_tweens_for(phaser_scene, element) {
    let old_tweens = phaser_scene.tweens.getTweensOf(element);
    for (let i = 0; i < old_tweens.length; i++) {
        old_tweens[i].remove();
    }
}

function background_fade_tween(phaser_scene, tween, color) {
    let fade_rect = phaser_scene.ui['fade_rectangle'];
    fade_rect.setFillStyle(color)

    clear_tweens_for(phaser_scene, fade_rect);

    tween.targets = fade_rect;
    phaser_scene.tweens.add(tween);
}

function set_background_music(phaser_scene, audio_key, audio_config) {
    const current_music = phaser_scene.game_state.background_music;

    if (current_music !== audio_key) {
        if (current_music !== null) {
            phaser_scene.audio[current_music].stop();
        }
        phaser_scene.game_state.background_music = audio_key;
        phaser_scene.audio[audio_key].play(merge_dictionaries({ loop: true }, audio_config));
    }
}

function background_music_tween(phaser_scene, action) {
    const current_music_key = phaser_scene.game_state.background_music;
    let music = phaser_scene.audio[current_music_key]

    clear_tweens_for(phaser_scene, music);

    let tween = action.tween;
    tween.targets = music;

    if (action.stop_on_completion) {
        tween.onComplete = music.stop.bind(music);
    }

    phaser_scene.tweens.add(tween);
}

function play_audio(phaser_scene, audio_key, audio_config) {
    phaser_scene.audio[audio_key].play(audio_config);
}

function stop_audio(phaser_scene, audio_key) {
    phaser_scene.audio[audio_key].stop();
}

function merge_dictionaries(base_dict, dict) {
    var merged = {};
    for (let property in base_dict) {
        merged[property] = base_dict[property];
    }
    for (let property in dict) {
        merged[property] = dict[property];
    }
    return merged;
}

function check_active_interaction(phaser_scene, interactions) {
    for (let i = 0; i < interactions.length; i++) {
        if (!('guard' in interactions[i])) {
            return true;
        } else {
            if (check_guard(phaser_scene.game_state, interactions[i].guard)) {
                return true;
            }
        }
    }
    return false;
}

function object_clicked(phaser_scene, object_name) {
    hide_message_if_open(phaser_scene);

    const cur_scene_id = phaser_scene.game_state.current_scene;
    const interactions = phaser_scene.scenes[cur_scene_id].interactive[object_name];
    process_actions(phaser_scene, interactions);
}

