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
    ShaderMaterial,
    Scene as ThreeScene,
    Vector3,
    WebGLRenderer,
} from 'three';

import { approach, mix, smooth } from '~/components/front/scene/easing';
import {
    IRAN_CENTRE,
    onGlobe,
    type Place,
} from '~/components/front/scene/geography';
import { createNetwork } from '~/components/front/scene/network';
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

export interface FieldFrame extends SceneFrame {
    readonly isReduced: boolean;
    readonly layer: number;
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
const ARC_LIFT = 0.34;
const SURFACE = 1.004;
const HOME_PLACE = -1;
const ARC_RATE = 3.394;
const HEAT_RATE = 6.322;
const FULL_ARC = 1.01;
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
    readonly #shared = {
        uLight: { value: 0 },
        uPixel: { value: 1 },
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
                uLayer: { value: 0 },
                uPointer: { value: new Vector3() },
                uSide: { value: 1 },
                uTo: { value: new Matrix4() },
                uToKind: { value: new Vector3() },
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

    #drawGlobe(frame: FieldFrame, strength: number, pose: Matrix4): void {
        this.#pins.visible = strength > 0;
        if (strength > 0) {
            const { uOpacity, uPlace, uPose } = uniformsOf(this.#pins.material);
            assign(uPose, pose);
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
            const isReached = strength > 0 && index <= frame.place;
            const growth = follow(
                uGrowth?.value,
                isReached ? FULL_ARC : 0,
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
            const { uGrowth, uOpacity, uPose } = uniformsOf(object.material);
            assign(uPose, pose);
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

    #show(from: Shape, to: Shape): void {
        const { geometry } = this.#particles;
        geometry.setAttribute('fromShape', this.#shapes[from]);
        geometry.setAttribute('toShape', this.#shapes[to]);
    }

    dispose(): void {
        for (const object of this.#objects) {
            object.geometry.dispose();
            object.material.dispose();
        }
        this.#renderer.dispose();
    }

    prepare(): void {
        for (const object of this.#objects) object.visible = true;
        for (const shape of Object.values(Shape)) {
            this.#show(shape, shape);
            this.#renderer.render(this.#scene, this.#camera);
        }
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
        const uniforms = uniformsOf(this.#particles.material);
        assign(uniforms.uFrom, shared ?? startPose);
        assign(uniforms.uTo, shared ?? finishPose);
        assign(uniforms.uFromKind, new Vector3(...start.kind));
        assign(uniforms.uToKind, new Vector3(...finish.kind));
        assign(uniforms.uBlend, blend);
        assign(uniforms.uLayer, frame.layer);
        assign(uniforms.uSide, -frame.side);
        assign(
            uniforms.uOpacity,
            mix(
                start.opacity(frame),
                finish.opacity(frame),
                smooth(0, 1, blend),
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
            (isOneMap ? 1 : mapLook ? presence(mapLook) : 0) *
                closingFade(frame),
            mapLook?.growth(frame) ?? 0,
            mapLook?.nodes ?? 0,
            shared ?? (mapLook === finish ? finishPose : startPose),
        );
        this.#drawGlobe(
            frame,
            presence(lands),
            lands === finish ? finishPose : startPose,
        );
        this.#renderer.render(this.#scene, this.#camera);
    }

    resize(width: number, height: number, pixelRatio: number): void {
        const ratio = Math.min(pixelRatio, MAX_PIXEL_RATIO);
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
    const lift = Math.min(ARC_LIFT, angle * 0.24);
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
        ? mix(1, faded, smooth(0, 1, moment.blend))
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
    return { uGrowth: { value: 0 }, uPose: { value: new Matrix4() } };
}

function uniformsOf(material: ShaderMaterial): Partial<Uniforms> {
    return material.uniforms;
}
