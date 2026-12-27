import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    Float32BufferAttribute,
    type IUniform,
    Line,
    LineSegments,
    type Material,
    Matrix4,
    NormalBlending,
    PerspectiveCamera,
    Points,
    Scene as ThreeScene,
    ShaderMaterial,
    Vector2,
    Vector3,
    Vector4,
    WebGLRenderer,
} from 'three';

import { approach, clamp, mix, smooth } from '~/components/front/scene/easing';
import { onGlobe } from '~/components/front/scene/geography';
import { createNetwork } from '~/components/front/scene/network';
import { IRAN_CENTRE, type Place } from '~/components/front/scene/places';
import {
    blendedPose,
    LOOKS,
    type SceneFrame,
    type SceneLook,
} from '~/components/front/scene/poses';
import { seededRandom } from '~/components/front/scene/random';
import {
    ARCS_FRAGMENT,
    ARCS_VERTEX,
    LINKS_FRAGMENT,
    LINKS_VERTEX,
    MAX_CALM_PLACES,
    NODES_FRAGMENT,
    NODES_VERTEX,
    PARTICLES_FRAGMENT,
    PARTICLES_VERTEX,
    PINS_FRAGMENT,
    PINS_VERTEX,
} from '~/components/front/scene/shaders';
import {
    createShapes,
    LAYERS,
    PARTICLES,
    Shape,
} from '~/components/front/scene/shapes';
import { type Moment, Scene } from '~/components/front/scene/timeline';

export interface CalmPlace {
    readonly bottom: number;
    readonly edge: number;
    readonly left: number;
    readonly right: number;
    readonly top: number;
}

export interface FieldFrame extends SceneFrame {
    readonly calm: readonly CalmPlace[];
    readonly isReduced: boolean;
    readonly layer: number;
    readonly layerLight: number;
    readonly moment: Moment;
    readonly place: number;
    readonly pointerStrength: number;
    readonly seconds: number;
}

type Uniforms = Record<string, IUniform>;

const FIELD_OF_VIEW = 30;
const HALF_HEIGHT = 5;
const MAX_PIXEL_RATIO = 2;
const SEED = 23;
const LINK_SEGMENTS = 10;
const ARC_SEGMENTS = 70;
const ARC_LIFT = 0.1;
const ARC_STEEPNESS = 0.16;
const SURFACE = 1.004;
const HOME_PLACE = -1;
const FAR_AWAY = -10_000;
const ARC_RATE = 3.394;
const HEAT_RATE = 6.322;
const FULL_ARC = 1.01;
const EARLY = 0.5;
const FLIGHT_SOFTNESS = 2;
const FULL_SIZE = 200;
const SMALLEST_SIZE = 0.4;
const SMALLEST_SHARE = 0.08;
const WHITE = 0xff_ff_ff;
const BLACK = 0;

export class PointField {
    readonly #arcs: readonly Line<BufferGeometry, ShaderMaterial>[];
    readonly #camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 90);
    readonly #links: LineSegments<BufferGeometry, ShaderMaterial>;
    readonly #nodes: Points<BufferGeometry, ShaderMaterial>;
    readonly #particles: Points<BufferGeometry, ShaderMaterial>;
    readonly #pins: Points<BufferGeometry, ShaderMaterial>;
    readonly #renderer: WebGLRenderer;
    readonly #scene = new ThreeScene();
    readonly #shapes: Readonly<Record<Shape, BufferAttribute>>;
    #height = 1;
    readonly #shared = {
        uCalm: {
            value: Array.from({ length: MAX_CALM_PLACES }, () => new Vector4()),
        },
        uCalmEdge: { value: Array.from({ length: MAX_CALM_PLACES }, () => 1) },
        uLight: { value: 0 },
        uPixel: { value: 1 },
        uScreen: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
    };

    constructor(
        canvas: HTMLCanvasElement,
        places: readonly Place[],
        layers = LAYERS,
    ) {
        this.#renderer = new WebGLRenderer({
            antialias: true,
            canvas,
            powerPreference: 'high-performance',
        });
        this.#camera.position.z =
            HALF_HEIGHT / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
        const shapes = createShapes(layers);
        this.#shapes = {
            [Shape.Dust]: new BufferAttribute(shapes.dust, 4),
            [Shape.Globe]: new BufferAttribute(shapes.globe, 4),
            [Shape.Map]: new BufferAttribute(shapes.map, 4),
            [Shape.Ring]: new BufferAttribute(shapes.ring, 4),
            [Shape.Stack]: new BufferAttribute(shapes.stack, 4),
        };
        this.#particles = new Points(
            this.#particleGeometry(layers),
            this.#material(PARTICLES_VERTEX, PARTICLES_FRAGMENT, {
                uAspect: { value: 1 },
                uBlend: { value: 0 },
                uFrom: { value: new Matrix4() },
                uFromKind: { value: new Vector3() },
                uFromShare: { value: 1 },
                uLayer: { value: 0 },
                uLayerLight: { value: 1 },
                uPointer: { value: new Vector3() },
                uSide: { value: 1 },
                uTo: { value: new Matrix4() },
                uToKind: { value: new Vector3() },
                uToShare: { value: 1 },
            }),
        );
        const network = createNetwork();
        this.#links = new LineSegments(
            linkGeometry(network.links),
            this.#material(LINKS_VERTEX, LINKS_FRAGMENT, posed()),
        );
        this.#nodes = new Points(
            nodeGeometry(network.nodes),
            this.#material(NODES_VERTEX, NODES_FRAGMENT, posed()),
        );
        this.#arcs = places.map(
            (place) =>
                new Line(
                    arcGeometry(place),
                    this.#material(ARCS_VERTEX, ARCS_FRAGMENT, {
                        ...posed(),
                        uHeat: { value: 0 },
                    }),
                ),
        );
        this.#pins = new Points(
            pinGeometry(places),
            this.#material(PINS_VERTEX, PINS_FRAGMENT, {
                ...posed(),
                uPlace: { value: 0 },
            }),
        );
        for (const object of this.#objects) {
            object.frustumCulled = false;
            this.#scene.add(object);
        }
    }

    get #objects() {
        return [
            this.#particles,
            this.#links,
            this.#nodes,
            ...this.#arcs,
            this.#pins,
        ];
    }

    #calm(places: readonly CalmPlace[], blend: number): void {
        const { uCalm, uCalmEdge } = this.#shared;
        const softness = 1 + FLIGHT_SOFTNESS * Math.sin(blend * Math.PI);
        for (const [index, box] of uCalm.value.entries()) {
            const place = places[index];
            uCalmEdge.value[index] = (place?.edge ?? 1) * softness;
            if (place) {
                box.set(
                    (place.left + place.right) / 2,
                    this.#height - (place.top + place.bottom) / 2,
                    (place.right - place.left) / 2,
                    (place.bottom - place.top) / 2,
                );
            } else {
                box.set(FAR_AWAY, FAR_AWAY, 0, 0);
            }
        }
    }

    #drawGlobe(frame: FieldFrame, strength: number, pose: Matrix4): void {
        this.#pins.visible = strength > 0;
        if (strength > 0) {
            const { uOpacity, uPlace, uPose, uSize } = uniformsOf(
                this.#pins.material,
            );
            assign(uPose, pose);
            assign(uSize, this.#sizeOf(pose));
            assign(uOpacity, strength);
            assign(uPlace, frame.place);
        }
        const follow = (current: unknown, goal: number, rate: number) =>
            frame.isReduced
                ? goal
                : approach(Number(current), goal, rate, frame.seconds);
        for (const [index, arc] of this.#arcs.entries()) {
            const { uGrowth, uHeat, uOpacity, uPose } = uniformsOf(
                arc.material,
            );
            const isShown = strength > 0 && index === frame.place;
            const growth = follow(
                uGrowth?.value,
                isShown ? FULL_ARC : 0,
                ARC_RATE,
            );
            assign(uGrowth, growth);
            assign(
                uHeat,
                follow(
                    uHeat?.value,
                    index === frame.place ? 1 : 0.12,
                    HEAT_RATE,
                ),
            );
            assign(uOpacity, strength);
            assign(uPose, pose);
            arc.visible = strength > 0 && growth > 0.01;
        }
    }

    #drawNetwork(
        strength: number,
        growth: number,
        nodes: number,
        pose: Matrix4,
    ): void {
        this.#links.visible = strength > 0 && growth > 0;
        this.#nodes.visible = strength > 0;
        for (const [object, opacity] of [
            [this.#links, strength],
            [this.#nodes, strength * nodes],
        ] as const) {
            const { uGrowth, uOpacity, uPose, uSize } = uniformsOf(
                object.material,
            );
            assign(uPose, pose);
            assign(uSize, this.#sizeOf(pose));
            assign(uGrowth, growth);
            assign(uOpacity, opacity);
        }
    }

    #material(
        vertexShader: string,
        fragmentShader: string,
        uniforms: Uniforms,
    ): ShaderMaterial {
        return new ShaderMaterial({
            blending: AdditiveBlending,
            depthTest: false,
            depthWrite: false,
            fragmentShader,
            transparent: true,
            uniforms: { ...this.#shared, uOpacity: { value: 0 }, ...uniforms },
            vertexShader,
        });
    }

    #particleGeometry(layers: number): BufferGeometry {
        const random = seededRandom(SEED);
        const geometry = new BufferGeometry();
        geometry.setAttribute(
            'position',
            new BufferAttribute(new Float32Array(PARTICLES * 3), 3),
        );
        geometry.setAttribute('fromShape', this.#shapes.map);
        geometry.setAttribute('toShape', this.#shapes.map);
        geometry.setAttribute(
            'chance',
            new BufferAttribute(
                Float32Array.from({ length: PARTICLES * 2 }, random),
                2,
            ),
        );
        geometry.setAttribute(
            'layer',
            new BufferAttribute(
                Float32Array.from(
                    { length: PARTICLES },
                    (_, index) => index % layers,
                ),
                1,
            ),
        );
        return geometry;
    }

    #pixelsOf(pose: Matrix4): number {
        return (pose.getMaxScaleOnAxis() * this.#height) / (2 * HALF_HEIGHT);
    }

    #shareOf({ crowdedBelow }: SceneLook, pose: Matrix4): number {
        return crowdedBelow === 0
            ? 1
            : clamp((this.#pixelsOf(pose) / crowdedBelow) ** 2, SMALLEST_SHARE);
    }

    #show(from: Shape, to: Shape): void {
        const { geometry } = this.#particles;
        geometry.setAttribute('fromShape', this.#shapes[from]);
        geometry.setAttribute('toShape', this.#shapes[to]);
    }

    #sizeOf(pose: Matrix4): number {
        return clamp(this.#pixelsOf(pose) / FULL_SIZE, SMALLEST_SIZE);
    }

    dispose(): void {
        for (const object of this.#objects) {
            object.geometry.dispose();
            object.material.dispose();
        }
        this.#renderer.dispose();
    }

    async prepare(signal: AbortSignal): Promise<boolean> {
        for (const object of this.#objects) object.visible = true;
        await this.#renderer.compileAsync(this.#scene, this.#camera);
        for (const shape of Object.values(Shape)) {
            await nextTask();
            if (signal.aborted) return false;
            this.#show(shape, shape);
            this.#renderer.render(this.#scene, this.#camera);
        }
        return true;
    }

    render(frame: FieldFrame): void {
        const { blend, from, to } = frame.moment;
        const [start, finish] = [LOOKS[from], LOOKS[to]];
        const startPose = start.pose(frame);
        const finishPose = finish.pose(frame);
        const isOneMap =
            from !== to &&
            start.shape === Shape.Map &&
            finish.shape === Shape.Map;
        const shared = isOneMap
            ? blendedPose(startPose, finishPose, smooth(0, 1, blend))
            : null;
        this.#show(start.shape, finish.shape);
        this.#shared.uTime.value = frame.time;
        this.#calm(frame.calm, blend);
        const uniforms = uniformsOf(this.#particles.material);
        assign(uniforms.uFrom, shared ?? startPose);
        assign(uniforms.uTo, shared ?? finishPose);
        assign(uniforms.uFromKind, new Vector3(...start.kind));
        assign(uniforms.uToKind, new Vector3(...finish.kind));
        assign(uniforms.uFromShare, this.#shareOf(start, startPose));
        assign(uniforms.uToShare, this.#shareOf(finish, finishPose));
        assign(uniforms.uBlend, blend);
        assign(uniforms.uLayer, frame.layer);
        assign(uniforms.uLayerLight, frame.layerLight);
        assign(uniforms.uSide, -frame.side);
        assign(
            uniforms.uOpacity,
            mix(
                start.opacity(frame),
                finish.opacity(frame),
                smooth(0, to === Scene.Closing ? EARLY : 1, blend),
            ),
        );
        assign(
            uniforms.uPointer,
            new Vector3(
                frame.pointer.x,
                -frame.pointer.y,
                frame.pointerStrength,
            ),
        );
        const presence = (look: SceneLook) =>
            (look === start ? 1 - smooth(0, 0.28, blend) : 0) +
            (look === finish && start !== finish ? smooth(0.72, 1, blend) : 0);
        const mapLook = [start, finish].find(
            (look) => look.shape === Shape.Map && presence(look) > 0,
        );
        const lands = LOOKS[Scene.Lands];
        this.#drawNetwork(
            mapLook && mapLook.opacity(frame) > 0
                ? (isOneMap ? 1 : presence(mapLook)) * closingFade(frame)
                : 0,
            mapLook?.growth(frame) ?? 0,
            mapLook?.nodes ?? 0,
            shared ?? (mapLook === finish ? finishPose : startPose),
        );
        this.#drawGlobe(
            frame,
            presence(lands) * lands.opacity(frame),
            lands === finish ? finishPose : startPose,
        );
        this.#renderer.render(this.#scene, this.#camera);
    }

    resize(width: number, height: number, pixelRatio: number): void {
        const ratio = Math.min(pixelRatio, MAX_PIXEL_RATIO);
        this.#height = height;
        this.#shared.uScreen.value.set(1 / ratio, 1 / ratio);
        this.#renderer.setPixelRatio(ratio);
        this.#renderer.setSize(width, height, false);
        this.#camera.aspect = width / height;
        this.#camera.updateProjectionMatrix();
        this.#shared.uPixel.value =
            ratio * Math.max(1.5, Math.min(2.3, height / 430));
        assign(
            uniformsOf(this.#particles.material).uAspect,
            this.#camera.aspect,
        );
    }

    setLight(isLight: boolean): void {
        this.#renderer.setClearColor(isLight ? WHITE : BLACK, 1);
        this.#shared.uLight.value = isLight ? 1 : 0;
        for (const { material } of this.#objects) {
            const shader: Material = material;
            shader.blending = isLight ? NormalBlending : AdditiveBlending;
        }
    }
}

function arcGeometry(place: Place): BufferGeometry {
    const start = new Vector3(...onGlobe(place));
    const end = new Vector3(...onGlobe(IRAN_CENTRE));
    const angle = start.angleTo(end);
    const lift = Math.min(ARC_LIFT, angle * ARC_STEEPNESS);
    const steps = Array.from(
        { length: ARC_SEGMENTS + 1 },
        (_, index) => index / ARC_SEGMENTS,
    );
    const points = steps.flatMap((along) => {
        const lifted = SURFACE + Math.sin(along * Math.PI) * lift;
        const point = start
            .clone()
            .multiplyScalar(Math.sin((1 - along) * angle))
            .addScaledVector(end, Math.sin(along * angle))
            .multiplyScalar(lifted / Math.sin(angle));
        return [point.x, point.y, point.z];
    });
    return geometryOf(points, 'along', steps, 1);
}

function assign(uniform: IUniform | undefined, value: unknown): void {
    if (uniform) uniform.value = value;
}

function closingFade({ isLight, moment }: FieldFrame): number {
    const faded = isLight ? 0.16 : 0.42;
    if (moment.from === Scene.Closing) return faded;
    return moment.to === Scene.Closing
        ? mix(1, faded, smooth(0, EARLY, moment.blend))
        : 1;
}

function geometryOf(
    positions: readonly number[],
    name: string,
    values: readonly number[],
    size: number,
): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute(name, new Float32BufferAttribute(values, size));
    return geometry;
}

function linkGeometry(
    links: ReturnType<typeof createNetwork>['links'],
): BufferGeometry {
    const steps = Array.from({ length: LINK_SEGMENTS }, (_, index) => [
        index / LINK_SEGMENTS,
        (index + 1) / LINK_SEGMENTS,
    ]).flat();
    const points = links.flatMap(({ from, phase, to }) =>
        steps.map((along) => ({ along, from, phase, to })),
    );
    return geometryOf(
        points.flatMap(({ along, from, to }) => [
            mix(from.point[0], to.point[0], along),
            mix(from.point[1], to.point[1], along),
            0,
        ]),
        'link',
        points.flatMap(({ along, from, phase, to }) => [
            mix(from.reach, to.reach, along),
            along,
            phase,
        ]),
        3,
    );
}

function nextTask(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 0));
}

function nodeGeometry(
    nodes: ReturnType<typeof createNetwork>['nodes'],
): BufferGeometry {
    return geometryOf(
        nodes.flatMap(({ point }) => [...point, 0]),
        'reach',
        nodes.map(({ reach }) => reach),
        1,
    );
}

function pinGeometry(places: readonly Place[]): BufferGeometry {
    return geometryOf(
        [...places, IRAN_CENTRE].flatMap((place) =>
            onGlobe(place).map((value) => value * SURFACE),
        ),
        'place',
        [...places.keys(), HOME_PLACE],
        1,
    );
}

function posed(): Uniforms {
    return {
        uGrowth: { value: 0 },
        uPose: { value: new Matrix4() },
        uSize: { value: 1 },
    };
}

function uniformsOf(material: ShaderMaterial): Partial<Uniforms> {
    return material.uniforms;
}
