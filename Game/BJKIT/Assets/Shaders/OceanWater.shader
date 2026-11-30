// Stylised sea for the board (built by Tools → Board → Build Ocean).
// Needs no depth or opaque texture (cheap on the web): the mesh carries the distance to the coast in uv0.x
// (metres), which drives the shallow → deep colour, the transparency, and the surf (swash at the waterline,
// lacy foam behind it, broken wave lines rolling in).
Shader "BJKIT/OceanWater"
{
    Properties
    {
        _ShallowColor ("Shallow Color", Color) = (0.40, 0.88, 0.82, 1)
        _MidColor ("Mid Color", Color) = (0.06, 0.55, 0.70, 1)
        _DeepColor ("Deep Color", Color) = (0.02, 0.24, 0.45, 1)
        _MidDistance ("Mid From Coast (m)", Float) = 7
        _DeepDistance ("Deep From Coast (m)", Float) = 45
        _ShallowAlpha ("Shallow Alpha", Range(0, 1)) = 0.5
        _DeepAlpha ("Deep Alpha", Range(0, 1)) = 1
        _SkyColor ("Sky Reflection", Color) = (0.72, 0.90, 1.0, 1)
        _Reflection ("Reflection Strength", Range(0, 1)) = 0.5
        _FresnelPower ("Fresnel Power", Float) = 4
        [Normal][NoScaleOffset] _NormalMap ("Ripples (normal map)", 2D) = "bump" {}
        _NormalTiling ("Ripple Tiling (per m)", Float) = 0.07
        _NormalStrength ("Ripple Strength", Range(0, 2)) = 0.5
        _SwellTiling ("Swell Tiling (per m)", Float) = 0.012
        _SwellStrength ("Swell Strength", Range(0, 2)) = 0.6
        _Speed ("Ripple Speed", Float) = 0.03
        _Gloss ("Sun Glint Size", Float) = 260
        _Specular ("Sun Glint Strength", Float) = 1.8
        _FoamColor ("Foam Color", Color) = (1, 1, 1, 0.95)
        _FoamWidth ("Waterline Foam (m)", Float) = 0.9
        _Swash ("Swash Reach (m)", Float) = 1.3
        _SwashSpeed ("Swash Speed", Float) = 0.35
        _WaveSpacing ("Wave Spacing (m)", Float) = 4.5
        _WaveSpeed ("Wave Speed", Float) = 0.09
        _WaveReach ("Waves Within (m)", Float) = 16
        _WaveStrength ("Wave Foam", Range(0, 1)) = 0.75
    }
    SubShader
    {
        Tags { "Queue" = "Transparent" "RenderType" = "Transparent" "RenderPipeline" = "UniversalPipeline" "IgnoreProjector" = "True" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite Off
        Cull Back

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode" = "UniversalForward" }
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fog
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            TEXTURE2D(_NormalMap); SAMPLER(sampler_NormalMap);
            CBUFFER_START(UnityPerMaterial)
                half4 _ShallowColor, _MidColor, _DeepColor, _SkyColor, _FoamColor;
                float _MidDistance, _DeepDistance, _ShallowAlpha, _DeepAlpha, _Reflection, _FresnelPower;
                float _NormalTiling, _NormalStrength, _SwellTiling, _SwellStrength, _Speed, _Gloss, _Specular;
                float _FoamWidth, _Swash, _SwashSpeed, _WaveSpacing, _WaveSpeed, _WaveReach, _WaveStrength;
            CBUFFER_END

            struct Attributes { float4 positionOS : POSITION; float2 uv : TEXCOORD0; };
            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float shore : TEXCOORD1;
                float fog : TEXCOORD2;
            };

            Varyings vert(Attributes i)
            {
                Varyings o;
                o.positionWS = TransformObjectToWorld(i.positionOS.xyz);
                o.positionCS = TransformWorldToHClip(o.positionWS);
                o.shore = i.uv.x;
                o.fog = ComputeFogFactor(o.positionCS.z);
                return o;
            }

            float Hash(float2 p) { return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
            float Noise(float2 p)
            {
                float2 i = floor(p), f = frac(p);
                f = f * f * (3.0 - 2.0 * f);
                return lerp(lerp(Hash(i), Hash(i + float2(1, 0)), f.x), lerp(Hash(i + float2(0, 1)), Hash(i + 1), f.x), f.y);
            }

            half3 Ripple(float2 uv, float2 move, float strength)
            {
                return UnpackNormalScale(SAMPLE_TEXTURE2D(_NormalMap, sampler_NormalMap, uv + move), strength);
            }

            half4 frag(Varyings i) : SV_Target
            {
                float t = _Time.y;
                float2 xz = i.positionWS.xz;
                float shore = i.shore;

                // ripples on top of a slow swell
                half3 n1 = Ripple(xz * _NormalTiling, float2(t, t * 0.6) * _Speed, _NormalStrength);
                half3 n2 = Ripple(xz * _NormalTiling * 1.73, float2(-t * 0.8, t) * _Speed, _NormalStrength);
                half3 n3 = Ripple(xz * _SwellTiling, float2(t * 0.3, t * 0.5) * _Speed, _SwellStrength);
                half3 nt = normalize(half3(n1.xy + n2.xy + n3.xy, n1.z * n2.z * n3.z));
                float3 N = normalize(float3(nt.x, nt.z, nt.y));             // flat water: tangent xy = world xz
                float3 V = normalize(_WorldSpaceCameraPos - i.positionWS);

                Light sun = GetMainLight(TransformWorldToShadowCoord(i.positionWS));
                half shadow = lerp(0.55, 1.0, sun.shadowAttenuation);

                // colour: turquoise shallows → blue → deep navy far out
                float mid = smoothstep(0.0, _MidDistance, shore);
                half3 col = lerp(_ShallowColor.rgb, _MidColor.rgb, mid);
                col = lerp(col, _DeepColor.rgb, smoothstep(_MidDistance * 0.5, _DeepDistance, shore));
                half ndl = saturate(dot(N, sun.direction));
                col *= lerp(0.78, 1.08, ndl) * shadow;

                half fres = pow(1.0 - saturate(dot(N, V)), _FresnelPower);
                col = lerp(col, _SkyColor.rgb, fres * _Reflection);
                float3 H = normalize(sun.direction + V);
                col += sun.color * pow(saturate(dot(N, H)), _Gloss) * _Specular * sun.shadowAttenuation;

                // surf
                float wob = Noise(xz * 0.5 + t * 0.12);
                float swash = (sin(t * _SwashSpeed * 6.2832 + wob * 2.5 + xz.x * 0.05) * 0.5 + 0.5) * _Swash;
                float edge = _FoamWidth * 0.4 + swash;
                float rim = 1.0 - smoothstep(edge * 0.55, edge, shore + (wob - 0.5) * 0.5);
                float lace = (1.0 - smoothstep(edge, edge + 1.8, shore)) * step(0.55, Noise(xz * 1.3 + t * 0.2)) * 0.5;
                float phase = shore / _WaveSpacing + t * _WaveSpeed;
                float r = frac(phase);
                float crest = smoothstep(0.0, 0.05, r) * (1.0 - smoothstep(0.05, 0.25, r));
                float reach = 1.0 - saturate(shore / _WaveReach);
                float broken = smoothstep(0.3, 0.65, Noise(xz * 0.22 + floor(phase) * 7.13));
                float waves = crest * reach * broken * _WaveStrength;
                col += crest * reach * 0.06;                                   // lighter water on the crest
                float foam = saturate(rim + lace + waves) * _FoamColor.a;
                col = lerp(col, _FoamColor.rgb * lerp(0.8, 1.0, shadow), foam);

                half alpha = lerp(_ShallowAlpha, _DeepAlpha, mid);
                alpha = max(alpha, max(foam, fres * 0.8));
                col = MixFog(col, i.fog);
                return half4(col, alpha);
            }
            ENDHLSL
        }
    }
    FallBack Off
}
