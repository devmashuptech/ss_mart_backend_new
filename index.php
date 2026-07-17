<?php

/**
 * Fallback entry when the web server document root is the Laravel project root
 * (e.g. public_html/testing) instead of public/. Delegates to public/index.php.
 */
require __DIR__.'/public/index.php';
