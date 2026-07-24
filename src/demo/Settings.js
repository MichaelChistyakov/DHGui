// Centralized settings object for the game
export const Settings = {
    consoleEnabled: true,
    Render: {
        antialias: true,
        logarithmicDepthBuffer: false,
        upscale: 1,
        toneMappingExposure: 1,
        outputColorSpace: 'SRGBColorSpace',
        toneMapping: 'LinearToneMapping',
        shadowMapType: 'BasicShadowMap'
    },
    Controls: {
        mouseSensitivity: 1,
        mouseSmoothing: 0.30577402647228086
    },
    UI: {
        statsUpdateIntervalMs: 250,
        Impulse: {
            maxDistancePx: 10,
            damping: 0.2,
            gainX: 0.75,
            gainY: 0.9
        }
    },
    PostEffects: {
        enabled: true,
        passProfilingEnabled: false,
        GTAO: {
            enabled: true,
            blendIntensity: 1,
            output: 'Default',
            radius: 0.25,
            distanceExponent: 1,
            thickness: 1,
            distanceFallOff: 1,
            scale: 1,
            samples: 16,
            screenSpaceRadius: false,
            lumaPhi: 10,
            depthPhi: 2,
            normalPhi: 3,
            pdRadius: 8,
            pdRings: 2,
            pdRadiusExponent: 2,
            pdSamples: 16
        },
        BodyCam: {
            enabled: true,
            distortionMode: 0,
            distortionIntensity: 1.5359477124183014,
            distortionScale: 1,
            /** @deprecated Use PostEffects.Vignette.diameter */
            vignetteDiameter: 0.43,
            /** @deprecated Use PostEffects.Vignette.hardness */
            vignetteHardness: 0.45,
            /** @deprecated Use PostEffects.Vignette.aspect */
            vignetteAspect: 1,
            /** @deprecated Use PostEffects.Vignette.swayIntensity */
            vignetteSwayIntensity: 0.45,
            chromaticAberration: -0.03,
            chromaticEdgeFalloff: 10,
            edgeBlur: 2.85,
            edgeBlurFalloff: 1
        },
        Vignette: {
            enabled: true,
            diameter: 0.43,
            hardness: 0.45,
            aspect: 1,
            /** Множитель смещения виньетки от покачивания камеры (см. {@link Player}). */
            swayIntensity: 0.45
        },
        RecoilPunch: {
            enabled: true,
            /** Hold punch+flash at full intensity (for tuning in Debug). */
            alwaysVisible: false,
            decay: 4,
            radius: 1.0696078431372549,
            strength: 0.05228758169934641,
            offsetX: 0.02287581699346404,
            offsetY: -0.009803921568627447,
            /** Soft screen bloom size vs punch radius. */
            flashSize: 0.08856209150326799,
            flashOpacity: 0.36601307189542476,
            /** `screen` | `additive` — how bloom composites over the frame. */
            flashBlendMode: 'screen',
            flashDecay: 7.058823529411765
        },
        MotionBlur: {
            enabled: false,
            strength: 0.24,
            maxStrength: 1,
            decay: 3
        },
        Bloom: {
            enabled: true,
            strength: 0.29,
            radius: 0.52,
            threshold: 0.75
        },
        AutoExposure: {
            enabled: false,
            /** false: target ∝ key/luma (ярче сцена → ниже экспозиция). true: target ∝ luma/key (обратная зависимость). */
            invertAdaptation: false,
            keyValue: 1.0130718954248366,
            minExposure: 0.24470588235294122,
            maxExposure: 2.464444444444444,
            speedUp: 1.568627450980392,
            speedDown: 1.65,
            sampleEveryNFrames: 10,
            sampleScale: 0.03980392156862746,
            centerWeight: 1,
            centerPower: 5,
            hysteresis: 0.0784313725490196,
            luminanceSmoothTau: 0.5062745098039215,
            brightCrush: 4,
            maxExposureDeltaPerSec: 2.9777777777777774
        },
        DoF: {
            enabled: false,
            focus: 1,
            aperture: 0.025,
            maxblur: 1
        },
        Glitch: {
            enabled: true,
            intensity: 0.23
        },
        Sharpen: {
            enabled: false,
            sharpness: 0.5163398692810458
        },
        ColorCorrection: {
            enabled: false,
            brightness: 0,
            contrast: 1,
            saturation: 1,
            hue: 0
        },
        LDR: {
            enabled: false,
            levels: 28,
            contrast: 1.08,
            dither: 0.028,
            scanline: 0.18
        },
        GlobalAverageGrade: {
            enabled: false,
            iterations: 15,
            intensity: 1,
            threshold: 0.75,
            debug: false,
            circleMode: false,
            colorized: true,
            reverse: true,
            saturation: true
        },
        Crosshair: {
            enabled: true,
            color: { r: 1, g: 1, b: 1, a: 0.37 },
            outlineColor: { r: 0, g: 0, b: 0, a: 1 },
            outlineThickness: 0,
            offsetX: 0,
            offsetY: 0,
            size: 2,
            thickness: 1,
            gap: 5,
            type: 1
        }
    },
    Player: {
        ThirdView: {
            enabled: false,
            distance: 4,
            cameraLocalHeight: 0.55,
            lookAtLocalY: 0.55,
            capsuleOpacity: 0.28
        },
        Camera: {
            fov: 75,
            near: 0.042614379084967347,
            far: 5000,
            runFovMultiplier: 1.06,
            runFovBlendSpeed: 12
        },
        SelfLight: {
            intensity: 0.1568627450980392
        },
        NaturalMotion: {
            enabled: true,
            intensity: 0.4,
            speed: 1,
            positionAmount: 0.0035,
            rotationAmount: 0.0028,
            enableTransitionSpeed: 8,
            applyInThirdPerson: false
        },
        CameraPivot: {
            enabled: true,
            enableTransitionSpeed: 10,
            parameterSmoothSpeed: 8,
            shake: {
                shoot: {
                    amplitude: 0,
                    duration: 0.08
                },
                jump: {
                    amplitude: 0.12,
                    duration: 0.14
                }
            },
            idle: {
                swayAngularSpeed: 0.6210284965607599,
                tiltAngle: 0.014128179932307021
            },
            walk: {
                swayAngularSpeed: 4.6210284965607595,
                tiltAngle: 0.015913309313243803
            },
            run: {
                swayAngularSpeed: 9.739054481930342,
                tiltAngle: 0.033770062233868324
            },
            vertical: {
                idle: {
                    frequency: 0.19871164974342176,
                    amplitude: 0.006676493066928704
                },
                walk: {
                    frequency: 1.15,
                    amplitude: 0.01
                },
                run: {
                    frequency: 2.1,
                    amplitude: 0.024
                }
            },
            turn: {
                tiltGain: 0.014,
                maxTilt: 0.09,
                smoothSpeed: 14,
                sign: 1
            }
        },
        HandsPivot: {
            enabled: true,
            enableTransitionSpeed: 10,
            parameterSmoothSpeed: 8,
            hideInThirdPerson: true,
            shake: {
                shoot: {
                    amplitude: 0.012,
                    duration: 0.09
                },
                jump: {
                    amplitude: 0.02,
                    duration: 0.14
                }
            },
            offset: {
                x: 0.02973856209150331,
                y: -0.08823529411764708,
                z: -0.055
            },
            rotation: {
                x: 0.009803921568627402,
                y: 0.0032679738562091803,
                z: 0
            },
            scale: {
                x: 0.64,
                y: 0.64,
                z: 0.64
            },
            lookLag: {
                horizontalSmoothSpeed: 22.83131346216836,
                verticalSmoothSpeed: 34.27710448738945,
                maxYawLagDegrees: 11.40779561087455,
                maxPitchLagDegrees: 8.947483349710668,
                lagTilt: {
                    maxDegrees: 6.086909051206463,
                    gain: 0.6738726935254941
                }
            },
            idle: {
                frequency: 0.21,
                amplitude: 0.003881428103504749
            },
            walk: {
                frequency: 1.08,
                amplitude: 0.005651271972922808
            },
            run: {
                frequency: 1.95,
                amplitude: 0.00679986898132984
            },
            placeholder: {
                width: 0.05,
                height: 0.05,
                depth: 0.34,
                color: 11385026
            }
        },
        TorchPivot: {
            enabled: true,
            hideInThirdPerson: false,
            offsetFromHands: {
                x: 0,
                y: -0.02,
                z: -0.12
            },
            capsuleMargin: 0.03,
            positionSmoothSpeed: 23,
            rotationSmoothSpeed: 10,
            /** Макс. угол (град) между сглаженным и фактическим кватернионом рук — при резком повороте не «уезжает» дальше. */
            maxHandsRotationLagDegrees: 16,
            /** Макс. отставание позиции фонарика от цели в локале viewContainer, м (0 — не ограничивать). */
            maxPositionLagMeters: 0.055,
            verticalHandsFollow: 0.5,
            verticalHandsPitchGain: 35
        },
        Torch: {
            enabled: true,
            color: 16775925,
            intensity: 46.40522875816993,
            distance: 46.954248366013076,
            angle: 27.5,
            penumbra: 0.1372549019607843,
            decay: 1.5359477124183005,
            castShadow: true,
            shadowMapSize: 1024,
            shadowBias: -0.00025,
            shadowNormalBias: 0.02,
            // Сдвиг оттенка от ручной яркости (колёсико): <100% — теплее, >100% — холоднее; при 100% = Torch.color
            warmth: {
                enabled: true,
                lowBrightnessBlend: 0.55,
                highBrightnessBlend: 0.45,
                warmColor: 0xff6a2a,
                coolColor: 0xb8dcff
            },
            halo: {
                intensity: 34.31597335953707,
                angleScale: 1.2111584234086692
            }
        },
        ShootTracer: {
            /** Persistent debug streak (does not fade) for tuning muzzle offset / look. */
            show: false,
            /** Local offset from weapon origin (weapon space), meters. */
            offset: {
                x: 0.002614379084967325,
                y: 0.08104575163398696,
                z: 0.31633986928104574
            },
            /** Extra push along aim direction after projecting the muzzle onto the aim ray (meters). */
            startForward: 0.6013071895424836,
            /** Cone: thin radius at muzzle (meters). */
            radiusStart: 0.0002,
            /**
             * Half-angle of cone expansion toward the hit (degrees).
             * End radius = radiusStart + length * tan(spreadAngleDeg).
             */
            spreadAngleDeg: 0.4,
            /** Soft glow shell size vs core (1 = off). */
            glowScale: 2.0130718954248366,
            /** Glow shell opacity relative to core opacity. */
            glowOpacity: 0.20915032679738563,
            opacity: 0.24248366013071893,
            /** Skip gameplay tracer when path shorter than this (meters). */
            minDistance: 0.25,
            duration: 0.08274509803921569,
            /** Length of the persistent debug tracer (meters). */
            debugLength: 40
        },
        /** Muzzle flash sprite on the weapon (plane + muzzle_flash.png), faces camera. */
        MuzzleFlash: {
            enabled: true,
            /** Keep visible for offset/size tuning (ignores duration fade). */
            showAlways: false,
            /** Local offset from weapon origin (weapon space), meters. */
            offset: {
                x: -0.0026143790849673474,
                y: 0.11241830065359473,
                z: -0.421568627450980452156862745098045
            },
            /** Plane size in meters. */
            size: 0.48248366013071897,
            opacity: 0.3137254901960784,
            /** Additive brightness multiplier. */
            intensity: 1.9607843137254903,
            /** Seconds until fully faded (when not showAlways). */
            duration: 0.10941176470588238,
            /** Base Z rotation (deg); plus random if randomRotation. */
            rotation: -147.05882352941177,
            randomRotation: true,
            /** `additive` | `screen` | `normal` */
            blendMode: 'additive'
        },
        /**
         * Omnidirectional muzzle flash light at the tracer start (brief PointLight pulse on shot).
         * Lights nearby surfaces on dark maps like a real muzzle blast.
         */
        MuzzleLight: {
            enabled: true,
            /** Hold at full intensity on the tracer muzzle for tuning. */
            showAlways: false,
            color: 16756832,
            /** Peak PointLight intensity at shot start. */
            intensity: 39.21568627450981,
            /** Reach in meters (0 = infinite). */
            distance: 14.183006535947712,
            decay: 0.8104575163398693,
            /** Seconds until intensity reaches 0. */
            duration: 0.055
        },
        Shadow: {
            enabled: true,
            intensity: -1.69,
            distance: 15,
            angle: 20,
            penumbra: 0.55,
            decay: 1.2,
            height: 2.2,
            targetYOffset: 0.02
        },
        Geometry: {
            height: 1.75,
            radius: 0.35,
            eyeOffsetFromCapsuleTop: 0.1
        },
        Physics: {
            friction: 0,
            footFriction: 16,
            restitution: 0,
            mass: 75,
            moveSpeed: 5.25,
            runSpeed: 8.75,
            jumpVelocity: 8.758169934640524,
            groundDeceleration: 40,
            landingVelocityScale: 0.55,
            landingSpeedRecoveryTime: 0.35,
            /** World Y floor for the capsule center — cannot fall below this. */
            minY: -10
        }
    },
    Physics: {
        timeScale: 1,
        gravity: -23.661998849031267,
        maxVelocityIterations: 5,
        maxPositionIterations: 5
    },
    Effects: {
        /** Debris dots when a bullet hits a surface. */
        ShootParticles: {
            enabled: true,
            /** Tint debris from hit surface albedo (UV texture sample). */
            useSurfaceColor: true,
            /** 0 = fallback color only, 1 = full surface sample. */
            surfaceColorBlend: 0.5882352941176471,
            /** Multiply sampled linear RGB (< 1 darkens chips). */
            surfaceColorDarken: 0.5555555555555556,
            count: 29,
            /** Initial scatter speed (m/s). */
            spread: 2.977777777777778,
            /** Base sphere radius (m). */
            size: 0.011248366013071897,
            /** 0…1 — random size multiplier. */
            sizeVariation: 0.40522875816993464,
            opacity: 1,
            /** Particle lifetime (seconds). */
            lifetime: 0.8274509803921569,
            gravity: 12,
            /** Fallback when surface sampling is off or fails. */
            color: 0x0c0c0c
        }
    },
    World: {
        Lighting: {
            ambientIntensity: 1,
            ambientColor: { r: 1, g: 1, b: 1, a: 1 },
            directionalIntensity: 0.5,
            directionalColor: { r: 1, g: 1, b: 1, a: 1 },
            shadowMapSize: 4096,
            directionalAngle: 45,
            directionalHeight: 50,
            directionalDistance: 50
        },
        Environment: {
            environmentIndex: 0
        }
    },
    Audio: {
        overallVolume: 1,
        backgroundMusicVolume: 0.29,
        backgroundMusicIndex: 19,
        playerSoundsVolume: 0.78,
        PlayerSounds: {
            stepVolume: 0.85,
            breathVolume: 0.65,
            breathIdleInterval: 3.6,
            breathWalkInterval: 2.2,
            breathRunInterval: 1.1,
            jumpVolume: 0.26,
            flashlightVolume: 0.75,
            landingVolume: 1,
            shootVolume: 1
        }
    }
};

export default Settings;
