// Soft column of gold light rising from each yellow special node: brightest at the foot and in the middle of
// the column, fading to nothing at the top and at the sides. Additive, no depth write.
Shader "BJKIT/SpecialBeam"
{
    Properties
    {
        _BaseColor ("Colour (alpha = strength)", Color) = (1, 0.93, 0.55, 0.8)
        _Shimmer ("Shimmer speed", Float) = 1.2
    }
    SubShader
    {
        Tags { "RenderPipeline" = "UniversalPipeline" "RenderType" = "Transparent" "Queue" = "Transparent" }
        Pass
        {
            Name "SpecialBeam"
            Tags { "LightMode" = "UniversalForward" }
            Blend SrcAlpha OneMinusSrcAlpha, Zero One   // painted over the sand (adding light vanished on pale sand); canvas alpha untouched
            ZWrite Off
            Cull Off
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                half _Shimmer;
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
                half facing = abs(dot(normalize(i.n), normalize(i.v)));          // 1 = middle of the column, 0 = its edge
                half up = 1.0h - i.uv.y;
                half flicker = 0.85h + 0.15h * sin(_Time.y * _Shimmer * 6.2831h + i.uv.y * 9.0h);
                half a = _BaseColor.a * up * up * (0.25h + 0.75h * pow(facing, 1.2h)) * flicker;
                return half4(_BaseColor.rgb, a);
            }
            ENDHLSL
        }
    }
}
