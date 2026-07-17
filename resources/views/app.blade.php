<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">

    {{-- Inline script to detect system dark mode preference and apply it immediately --}}
    <script>
        (function() {
            const appearance = '{{ $appearance ?? 'system' }}';

            if (appearance === 'system') {
                const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                if (prefersDark) {
                    document.documentElement.classList.add('dark');
                }
            }
        })();
    </script>

    {{-- Inline style to set the HTML background color based on our theme in app.css --}}
    <style>
        html {
            background-color: var(--background, oklch(1 0 0));
        }

        html.dark {
            background-color: var(--background, oklch(0.145 0 0));
        }
    </style>

    <title inertia>{{ $appSettings['site_title'] ?? config('app.name', 'Laravel') }}</title>

    @if (!empty($appSettings['favicon']))
        <link rel="icon" href="{{ $appSettings['favicon'] }}" type="image/x-icon">
    @else
        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    @endif
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">

    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600" rel="stylesheet" />

    @viteReactRefresh
    @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
    @inertiaHead

    {{-- Theme CSS overrides – placed after Vite assets so they win the cascade --}}
    @if (isset($themeStyles) && $themeStyles !== '')
        <style>
            {!! $themeStyles !!}
        </style>
    @endif

    {{-- Custom font (REQ-08) --}}
    @if (
        !empty($appSettings['use_custom_font']) &&
            $appSettings['use_custom_font'] === '1' &&
            !empty($appSettings['custom_font_url']))
        @php
            $customFontUrl = $appSettings['custom_font_url'];
            $fontExt = strtolower(pathinfo($customFontUrl, PATHINFO_EXTENSION));
            $fontFormatMap = ['ttf' => 'truetype', 'woff' => 'woff', 'woff2' => 'woff2'];
            $fontFormat = $fontFormatMap[$fontExt] ?? 'truetype';
        @endphp
        <style>
            @font-face {
                font-family: 'CustomSiteFont';
                src: url('{{ $customFontUrl }}') format('{{ $fontFormat }}');
                font-weight: normal;
                font-style: normal;
                font-display: swap;
            }

            body {
                font-family: 'CustomSiteFont', sans-serif;
            }
        </style>
    @endif

    {{-- Font size (REQ-06) --}}
    @php
        $fontSize = $appSettings['font_size'] ?? '14';
        $validFontSizes = ['14', '16', '18', '20'];
        if (!in_array($fontSize, $validFontSizes)) {
            $fontSize = '16';
        }
    @endphp
    @if ($fontSize !== '16')
        <style>
            body {
                font-size: {{ $fontSize }}px;
            }

            :root {
                --base-font-size: {{ $fontSize }}px;
            }
        </style>
    @endif

    {{-- ── Page Loader ──────────────────────────────────────── --}}
    @php
        $_ls = $appSettings ?? [];
        $showLoader = ($_ls['loader_enabled'] ?? '0') === '1' && !(request()->is('admin') || request()->is('admin/*'));
        if ($showLoader) {
            $loaderType = $_ls['loader_type'] ?? 'spinner';
            if (!in_array($loaderType, ['spinner', 'dots', 'bar', 'logo_pulse'], true)) {
                $loaderType = 'spinner';
            }
            $loaderBg = preg_replace('/[^a-zA-Z0-9#(),. %]/', '', $_ls['loader_bg_color'] ?? '#ffffff');
            $loaderAccent = preg_replace('/[^a-zA-Z0-9#(),. %]/', '', $_ls['loader_accent_color'] ?? '#000000');
            $loaderShowLogo = ($_ls['loader_show_logo'] ?? '0') === '1';
            $loaderText = $_ls['loader_text'] ?? '';
            $loaderMinDuration = max(0, min(10000, (int) ($_ls['loader_min_duration'] ?? 500)));
            $loaderFadeDuration = max(100, min(2000, (int) ($_ls['loader_fade_duration'] ?? 400)));
            $siteLogoUrl = $_ls['app_logo'] ?? '';
            // Faint variant of accent for track rings
            if (preg_match('/^#([0-9a-fA-F]{6})$/', $loaderAccent, $m)) {
                [$lr, $lg, $lb] = [
                    hexdec(substr($m[1], 0, 2)),
                    hexdec(substr($m[1], 2, 2)),
                    hexdec(substr($m[1], 4, 2)),
                ];
                $loaderAccentFaint = "rgba({$lr},{$lg},{$lb},0.15)";
            } elseif (preg_match('/^#([0-9a-fA-F]{3})$/', $loaderAccent, $m)) {
                $loaderAccentFaint =
                    'rgba(' .
                    hexdec($m[1][0] . $m[1][0]) .
                    ',' .
                    hexdec($m[1][1] . $m[1][1]) .
                    ',' .
                    hexdec($m[1][2] . $m[1][2]) .
                    ',0.15)';
            } else {
                $loaderAccentFaint = $loaderAccent;
            }
        }
    @endphp
    @if ($showLoader ?? false)
        <style>
            #page-loader {
                position: fixed;
                inset: 0;
                z-index: 99999;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 16px;
                background-color: {!! $loaderBg !!};
                transition: opacity {!! $loaderFadeDuration !!}ms ease, visibility {!! $loaderFadeDuration !!}ms ease
            }

            #page-loader.pl-hiding {
                opacity: 0;
                visibility: hidden
            }

            .pl-spinner-wrap {
                position: relative;
                width: 48px;
                height: 48px
            }

            .pl-spinner-track {
                position: absolute;
                inset: 0;
                border: 4px solid {!! $loaderAccentFaint !!};
                border-radius: 50%
            }

            .pl-spinner {
                position: absolute;
                inset: 0;
                border: 4px solid transparent;
                border-top-color: {!! $loaderAccent !!};
                border-radius: 50%;
                animation: pl-spin .8s linear infinite
            }

            @keyframes pl-spin {
                to {
                    transform: rotate(360deg)
                }
            }

            .pl-dots {
                display: flex;
                gap: 8px
            }

            .pl-dot {
                width: 12px;
                height: 12px;
                border-radius: 50%;
                background: {!! $loaderAccent !!};
                animation: pl-bounce 1.2s ease-in-out infinite
            }

            .pl-dot:nth-child(2) {
                animation-delay: .2s
            }

            .pl-dot:nth-child(3) {
                animation-delay: .4s
            }

            @keyframes pl-bounce {

                0%,
                80%,
                100% {
                    transform: scale(.6);
                    opacity: .5
                }

                40% {
                    transform: scale(1);
                    opacity: 1
                }
            }

            .pl-bar-track {
                position: relative;
                width: 200px;
                height: 4px;
                border-radius: 2px;
                overflow: hidden
            }

            .pl-bar-bg {
                position: absolute;
                inset: 0;
                background: {!! $loaderAccent !!};
                opacity: .15
            }

            .pl-bar-fill {
                position: absolute;
                inset: 0 auto 0 0;
                width: 40%;
                background: {!! $loaderAccent !!};
                border-radius: 2px;
                animation: pl-bar 1.5s ease-in-out infinite
            }

            @keyframes pl-bar {
                0% {
                    transform: translateX(-150%)
                }

                100% {
                    transform: translateX(375%)
                }
            }

            .pl-logo-pulse {
                animation: pl-pulse 1.5s ease-in-out infinite
            }

            @keyframes pl-pulse {

                0%,
                100% {
                    opacity: 1;
                    transform: scale(1)
                }

                50% {
                    opacity: .65;
                    transform: scale(.94)
                }
            }

            .pl-text {
                font-size: 14px;
                color: {!! $loaderAccent !!};
                font-family: inherit;
                opacity: .8;
                letter-spacing: .02em
            }
        </style>
        @php
            $loaderConfigJson = [
                'type' => $loaderType,
                'bg' => $loaderBg,
                'accent' => $loaderAccent,
                'accentFaint' => $loaderAccentFaint,
                'showLogo' => $loaderShowLogo,
                'logoUrl' => $siteLogoUrl,
                'text' => $loaderText,
                'fadeDuration' => $loaderFadeDuration,
            ];
        @endphp
        <script>
            window.__loaderConfig = @json($loaderConfigJson);
        </script>
    @endif

    {{-- Google Analytics 4 (storefront only) --}}
    @php
        $gaId = $appSettings['google_analytics_id'] ?? '';
        $isAdminView = request()->is('admin') || request()->is('admin/*');
    @endphp
    @if (!empty($gaId) && !$isAdminView)
        <script async src="https://www.googletagmanager.com/gtag/js?id={{ e($gaId) }}"></script>
        <script>
            window.dataLayer = window.dataLayer || [];

            function gtag() {
                dataLayer.push(arguments);
            }
            gtag('js', new Date());
            gtag('config', '{{ e($gaId) }}', {
                send_page_view: false
            });
            window.__gaId = '{{ e($gaId) }}';
        </script>
    @endif
</head>

<body class="font-sans antialiased">
    @if ($showLoader ?? false)
        <div id="page-loader" role="presentation" aria-hidden="true">
            @if ($loaderShowLogo && !empty($siteLogoUrl))
                <img src="{{ $siteLogoUrl }}" alt=""
                    class="{{ $loaderType === 'logo_pulse' ? 'pl-logo-pulse' : '' }}"
                    style="height:60px;width:auto;object-fit:contain;max-width:200px">
            @endif
            @switch($loaderType)
                @case('spinner')
                    <div class="pl-spinner-wrap">
                        <div class="pl-spinner-track"></div>
                        <div class="pl-spinner"></div>
                    </div>
                @break

                @case('dots')
                    <div class="pl-dots">
                        <div class="pl-dot"></div>
                        <div class="pl-dot"></div>
                        <div class="pl-dot"></div>
                    </div>
                @break

                @case('bar')
                    <div class="pl-bar-track">
                        <div class="pl-bar-bg"></div>
                        <div class="pl-bar-fill"></div>
                    </div>
                @break

                @case('logo_pulse')
                    @if (!($loaderShowLogo && !empty($siteLogoUrl)))
                        <div class="pl-spinner-wrap">
                            <div class="pl-spinner-track"></div>
                            <div class="pl-spinner"></div>
                        </div>
                    @endif
                @break
            @endswitch
            @if (!empty($loaderText))
                <p class="pl-text">{{ $loaderText }}</p>
            @endif
        </div>
        <script>
            (function() {
                var min = {{ $loaderMinDuration }},
                    fade = {{ $loaderFadeDuration }},
                    minDone = false,
                    reactDone = false;

                function hide() {
                    var el = document.getElementById('page-loader');
                    if (!el) return;
                    el.classList.add('pl-hiding');
                    setTimeout(function() {
                        if (el && el.parentNode) el.parentNode.removeChild(el);
                    }, fade);
                }

                function check() {
                    if (minDone && reactDone) hide();
                }
                setTimeout(function() {
                    minDone = true;
                    check();
                }, min);
                window.__hidePageLoader = function() {
                    reactDone = true;
                    check();
                };
                setTimeout(function() {
                    minDone = true;
                    reactDone = true;
                    check();
                }, min + 8000);
            })();
        </script>
    @endif
    @inertia
</body>

</html>
