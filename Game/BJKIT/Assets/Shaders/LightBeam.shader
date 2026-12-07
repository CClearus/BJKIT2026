// The lighthouse's sweeping light: a soft cone from the lamp, brightest at the lamp and in the middle of the cone,
// fading to nothing at its far end and its sides. Alpha-blended (adding light vanished on the pale sand, as with
// the special beams), no depth write. uv.y = 0 at the lamp, 1 at the far end.
Shader "BJKIT/LightBeam"
{
    Properties
    {
        _BaseColor ("Colour (alpha = strength)", Color) = (1, 0.95, 0.75, 0.55)
        _Falloff ("Fade along the beam", Float) = 1.6
    }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Transparent" "Queue" = "Transparent" }
        Pass
        {
            Name "LightBeam"
            Tags { "LightMode" = "UniversalForward" }
            Blend SrcAlpha OneMinusSrcAlpha, Zero One
            ZWrite Off
            Cull Off
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half _Falloff;
            CBUFFER_END
            struct Attributes { float4 positionOS : POSITION; float3 normalOS : NORMAL; float2 uv : TEXCOORD0; };
            struct Varyings { float4 positionCS : SV_POSITION; float2 uv : TEXCOORD0; float3 n : TEXCOORD1; float3 v : TEXCOORD2; };
            Varyings Vert(Attributes i)
            {
                Varyings o;
                float3 ws = TransformObjectToWorld(i.positionOS.xyz);
                o.positionCS = TransformWorldToHClip(ws);
                o.uv = i.uv;
                o.n = TransformObjectToWorldNormal(i.normalOS);
                o.v = GetWorldSpaceViewDir(ws);
                return o;
            }
            half4 Frag(Varyings i) : SV_Target
            {
                half facing = abs(dot(normalize(i.n), normalize(i.v)));   // 1 = middle of the cone, 0 = its edge
                half along = pow(saturate(1.0h - i.uv.y), _Falloff);
                half a = _BaseColor.a * along * (0.15h + 0.85h * pow(facing, 1.5h));
                return half4(_BaseColor.rgb, a);
            }
            ENDHLSL
        }
    }
}
