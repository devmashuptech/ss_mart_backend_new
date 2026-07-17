<?php
/**
 * Pre-Installation Setup Script
 *
 * This script runs BEFORE the Laravel installer to:
 * 1. Configure database (.env file)
 * 2. Install dependencies (composer install)
 * 3. Redirect to main installer
 */

// Prevent direct access if already installed
if (file_exists(__DIR__.'/storage/app/installed')) {
    header('Location: /');
    exit('Application is already installed. Redirecting...');
}

// Check if setup is complete
if (file_exists(__DIR__.'/vendor/autoload.php') && file_exists(__DIR__.'/.env') && filesize(__DIR__.'/.env') > 100) {
    header('Location: /install');
    exit('Setup already complete. Redirecting to installer...');
}

$error = null;
$output = [];
$composerInstalled = false;
$currentStep = 'database'; // Steps: database, composer, complete

// Determine current step
$envExists = file_exists(__DIR__.'/.env');
if ($envExists && filesize(__DIR__.'/.env') > 100) {
    $currentStep = 'composer';
}
if (file_exists(__DIR__.'/vendor/autoload.php')) {
    $currentStep = 'complete';
}

// Handle database configuration
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['configure_database'])) {
    $appName = $_POST['app_name'] ?? 'Ecom AI RainTech';
    $dbHost = '127.0.0.1'; // Fixed value
    $dbPort = '3306'; // Fixed value
    $dbName = $_POST['db_name'] ?? '';
    $dbUsername = $_POST['db_username'] ?? '';
    $dbPassword = $_POST['db_password'] ?? '';

    if (empty($appName) || empty($dbName) || empty($dbUsername)) {
        $error = 'Application name, database name and username are required.';
    } else {
        // Test database connection first
        try {
            $dsn = "mysql:host={$dbHost};port={$dbPort};dbname={$dbName}";
            $pdo = new PDO($dsn, $dbUsername, $dbPassword);
            $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

            // Connection successful, create .env file
            if (! file_exists(__DIR__.'/.env.example')) {
                $error = '.env.example file not found. Cannot create environment file.';
            } else {
                // Copy .env.example to .env
                $envContent = file_get_contents(__DIR__.'/.env.example');

                // Replace only specific values, keep everything else unchanged
                $envContent = preg_replace('/^APP_NAME=.*/m', 'APP_NAME="'.addslashes($appName).'"', $envContent);
                $envContent = preg_replace('/^DB_CONNECTION=.*/m', 'DB_CONNECTION=mysql', $envContent);

                // Ensure DB fields are uncommented and set
                $envContent = preg_replace('/^#?\s*DB_HOST=.*/m', 'DB_HOST='.$dbHost, $envContent);
                $envContent = preg_replace('/^#?\s*DB_PORT=.*/m', 'DB_PORT='.$dbPort, $envContent);
                $envContent = preg_replace('/^#?\s*DB_DATABASE=.*/m', 'DB_DATABASE='.$dbName, $envContent);
                $envContent = preg_replace('/^#?\s*DB_USERNAME=.*/m', 'DB_USERNAME='.$dbUsername, $envContent);
                $envContent = preg_replace('/^#?\s*DB_PASSWORD=.*/m', 'DB_PASSWORD='.$dbPassword, $envContent);

                // Generate random APP_KEY
                $appKey = 'base64:'.base64_encode(random_bytes(32));
                $envContent = preg_replace('/^APP_KEY=.*/m', 'APP_KEY='.$appKey, $envContent);

                // Write .env file
                if (file_put_contents(__DIR__.'/.env', $envContent)) {
                    $currentStep = 'composer';
                    $output[] = '✓ Database connection successful!';
                    $output[] = '✓ Environment file (.env) created successfully!';
                    $output[] = '✓ Application key generated!';
                    $output[] = "✓ Application name set to: {$appName}";
                } else {
                    $error = 'Failed to write .env file. Check directory permissions.';
                }
            }
        } catch (PDOException $e) {
            $error = 'Database connection failed: '.$e->getMessage();
        }
    }
}

// Handle composer installation
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['run_setup'])) {

    if (! function_exists('exec')) {
        $error = 'The <code>exec()</code> PHP function is disabled on this server. You must run <code>composer install</code> manually via SSH/terminal in the project root, then refresh this page.';
    } else {
        set_time_limit(0);
        ini_set('max_execution_time', 0);

        // Find composer executable
        $composerBin = null;
        foreach (['composer', 'composer.phar', '/usr/local/bin/composer', '/usr/bin/composer'] as $bin) {
            $vOut = [];
            $vCode = 1;
            @exec($bin.' --version 2>&1', $vOut, $vCode);
            if ($vCode === 0) {
                $composerBin = $bin;
                break;
            }
        }

        if (! $composerBin) {
            $error = 'Composer is not installed or not in PATH. Install it from <a href="https://getcomposer.org" target="_blank">getcomposer.org</a>, then run <code>composer install</code> in the project root and refresh.';
        } else {
            $vOut = [];
            @exec($composerBin.' --version 2>&1', $vOut);
            $composerVersionStr = $vOut[0] ?? 'Found';
            $output[] = "\u2713 Found: {$composerVersionStr}";
            $output[] = 'Installing dependencies (this may take a few minutes)...';

            chdir(__DIR__);

            $composerHome = sys_get_temp_dir().DIRECTORY_SEPARATOR.'composer_setup_home';
            if (! is_dir($composerHome)) {
                @mkdir($composerHome, 0755, true);
            }
            putenv("COMPOSER_HOME={$composerHome}");
            putenv("HOME={$composerHome}");
            putenv('COMPOSER_NO_INTERACTION=1');

            $installOutput = [];
            $returnCode = 1;
            @exec($composerBin.' install --no-interaction --prefer-dist --optimize-autoloader 2>&1', $installOutput, $returnCode);

            if ($returnCode === 0) {
                $output = array_merge($output, $installOutput);
                $output[] = '\u2713 Dependencies installed successfully!';
                $composerInstalled = true;
                $currentStep = 'complete';
            } else {
                $error = 'Composer install failed. See output below for details.';
                $output = array_merge($output, $installOutput);
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Application Setup</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        
        .container {
            background: white;
            border-radius: 12px;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
            max-width: 600px;
            width: 100%;
            padding: 40px;
        }
        
        h1 {
            color: #333;
            margin-bottom: 10px;
            font-size: 28px;
        }
        
        .subtitle {
            color: #666;
            margin-bottom: 30px;
            font-size: 14px;
        }
        
        .info-box {
            background: #e3f2fd;
            border-left: 4px solid #2196f3;
            padding: 15px;
            margin-bottom: 25px;
            border-radius: 4px;
        }
        
        .info-box h3 {
            color: #1976d2;
            margin-bottom: 10px;
            font-size: 16px;
        }
        
        .info-box p {
            color: #555;
            line-height: 1.6;
            font-size: 14px;
        }
        
        .requirements {
            background: #f5f5f5;
            padding: 15px;
            border-radius: 4px;
            margin-bottom: 25px;
        }
        
        .requirements h3 {
            color: #333;
            margin-bottom: 10px;
            font-size: 16px;
        }
        
        .requirement {
            padding: 8px 0;
            display: flex;
            align-items: center;
            font-size: 14px;
        }
        
        .requirement-icon {
            margin-right: 10px;
            font-size: 18px;
        }
        
        .success { color: #4caf50; }
        .error { color: #f44336; }
        
        .alert {
            padding: 15px;
            border-radius: 4px;
            margin-bottom: 20px;
        }
        
        .alert-error {
            background: #ffebee;
            border-left: 4px solid #f44336;
            color: #c62828;
        }
        
        .alert-success {
            background: #e8f5e9;
            border-left: 4px solid #4caf50;
            color: #2e7d32;
        }
        
        .output-box {
            background: #263238;
            color: #aed581;
            padding: 15px;
            border-radius: 4px;
            margin-top: 20px;
            max-height: 400px;
            overflow-y: auto;
            font-family: 'Courier New', monospace;
            font-size: 12px;
            line-height: 1.6;
        }
        
        .output-box pre {
            white-space: pre-wrap;
            word-wrap: break-word;
        }
        
        button {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border: none;
            padding: 15px 40px;
            border-radius: 6px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            width: 100%;
            transition: transform 0.2s, box-shadow 0.2s;
        }
        
        button:hover {
            transform: translateY(-2px);
            box-shadow: 0 10px 20px rgba(102, 126, 234, 0.4);
        }
        
        button:active {
            transform: translateY(0);
        }
        
        button:disabled {
            background: #ccc;
            cursor: not-allowed;
            transform: none;
        }
        
        .loader {
            border: 3px solid #f3f3f3;
            border-top: 3px solid #667eea;
            border-radius: 50%;
            width: 40px;
            height: 40px;
            animation: spin 1s linear infinite;
            margin: 20px auto;
        }
        
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
        
        .redirect-message {
            text-align: center;
            color: #4caf50;
            font-weight: 600;
            margin-top: 15px;
        }
        
        .form-group {
            margin-bottom: 20px;
        }
        
        .form-group label {
            display: block;
            margin-bottom: 8px;
            color: #333;
            font-weight: 500;
            font-size: 14px;
        }
        
        .form-group input {
            width: 100%;
            padding: 12px;
            border: 1px solid #ddd;
            border-radius: 6px;
            font-size: 14px;
            transition: border-color 0.3s;
        }
        
        .form-group input:focus {
            outline: none;
            border-color: #667eea;
            box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }
        
        .form-group small {
            display: block;
            margin-top: 5px;
            color: #666;
            font-size: 12px;
        }
        
        .step-indicator {
            display: flex;
            justify-content: space-between;
            margin-bottom: 30px;
            position: relative;
        }
        
        .step-indicator::before {
            content: '';
            position: absolute;
            top: 20px;
            left: 0;
            right: 0;
            height: 2px;
            background: #e0e0e0;
            z-index: 0;
        }
        
        .step {
            flex: 1;
            text-align: center;
            position: relative;
            z-index: 1;
        }
        
        .step-circle {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            background: #e0e0e0;
            color: #999;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 10px;
            font-weight: 600;
            transition: all 0.3s;
        }
        
        .step.active .step-circle {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            box-shadow: 0 4px 10px rgba(102, 126, 234, 0.4);
        }
        
        .step.completed .step-circle {
            background: #4caf50;
            color: white;
        }
        
        .step-label {
            font-size: 12px;
            color: #666;
            font-weight: 500;
        }
        
        .step.active .step-label {
            color: #667eea;
            font-weight: 600;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🚀 Application Setup</h1>
        <p class="subtitle">Automated Installation Wizard</p>
        
        <!-- Step Indicator -->
        <div class="step-indicator">
            <div class="step <?php echo $currentStep === 'database' ? 'active' : ($currentStep !== 'database' ? 'completed' : ''); ?>">
                <div class="step-circle"><?php echo $currentStep === 'database' ? '1' : '✓'; ?></div>
                <div class="step-label">Database</div>
            </div>
            <div class="step <?php echo $currentStep === 'composer' ? 'active' : ($currentStep === 'complete' ? 'completed' : ''); ?>">
                <div class="step-circle"><?php echo $currentStep === 'complete' ? '✓' : '2'; ?></div>
                <div class="step-label">Dependencies</div>
            </div>
            <div class="step <?php echo $currentStep === 'complete' ? 'active' : ''; ?>">
                <div class="step-circle">3</div>
                <div class="step-label">Complete</div>
            </div>
        </div>
        
        <?php if ($currentStep === 'database') { ?>
            <!-- Step 1: Database Configuration -->
            <div class="info-box">
                <h3>📊 Database Configuration</h3>
                <p>Configure your database connection. This will automatically create your .env file with the provided credentials.</p>
            </div>
            
            <?php if ($error) { ?>
                <div class="alert alert-error">
                    <strong>⚠ Error:</strong><br>
                    <?php echo htmlspecialchars($error); ?>
                </div>
            <?php } ?>
            
            <?php if (! empty($output)) { ?>
                <div class="alert alert-success">
                    <?php foreach ($output as $line) { ?>
                        <?php echo htmlspecialchars($line); ?><br>
                    <?php } ?>
                </div>
            <?php } ?>
            
            <form method="POST">
                <div class="form-group">
                    <label for="app_name">Application Name</label>
                    <input type="text" id="app_name" name="app_name" value="Ecom AI RainTech" required>
                    <small>Your application's display name</small>
                </div>
                
                <div class="form-group">
                    <label for="db_name">Database Name</label>
                    <input type="text" id="db_name" name="db_name" placeholder="your_database_name" required>
                    <small>The database must already exist on your MySQL server</small>
                </div>
                
                <div class="form-group">
                    <label for="db_username">Database Username</label>
                    <input type="text" id="db_username" name="db_username" placeholder="root" required>
                </div>
                
                <div class="form-group">
                    <label for="db_password">Database Password</label>
                    <input type="password" id="db_password" name="db_password" placeholder="Enter password (can be empty)">
                    <small>Leave blank if no password is set</small>
                </div>
                
                <button type="submit" name="configure_database" value="1">
                    Test Connection & Continue
                </button>
            </form>
            
        <?php } elseif ($currentStep === 'composer') { ?>
            <!-- Step 2: Composer Install -->
            <?php $execAvailable = function_exists('exec'); ?>

            <?php if (! $execAvailable) { ?>
                <!-- exec() disabled: show SSH instructions -->
                <div class="info-box">
                    <h3>🔒 Automatic install not available</h3>
                    <p>Your hosting provider has disabled PHP's <code>exec()</code> function, so dependencies must be installed manually via SSH. Follow the steps below.</p>
                </div>

                <div style="background:#f5f5f5;border-radius:8px;padding:20px;margin-bottom:20px;">
                    <h3 style="color:#333;margin-bottom:15px;font-size:15px;">📡 Hostinger SSH Instructions</h3>

                    <div style="counter-reset:step;">
                        <?php
                        $steps = [
                            ['Log in to <strong>hPanel</strong> (hpanel.hostinger.com) → select your website → <strong>SSH Access</strong>.', ''],
                            ['Enable SSH if not already on, then click <strong>Connect</strong> or use any SSH client with the shown host/port.', ''],
                            ['Once connected, navigate to your project root:', 'cd ~/public_html'],
                            ['Install PHP dependencies:', 'composer install --no-dev --optimize-autoloader'],
                            ['Come back here and click <strong>"I\'ve Done This — Check Again"</strong> below.', ''],
                        ];
                foreach ($steps as $i => $step) { ?>
                        <div style="display:flex;gap:15px;margin-bottom:14px;align-items:flex-start;">
                            <span style="min-width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#667eea,#764ba2);color:white;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0;"><?php echo $i + 1; ?></span>
                            <div style="flex:1;padding-top:3px;">
                                <span style="font-size:14px;color:#333;"><?php echo $step[0]; ?></span>
                                <?php if ($step[1]) { ?>
                                <div style="background:#263238;color:#aed581;padding:8px 12px;border-radius:4px;margin-top:6px;font-family:monospace;font-size:13px;"><?php echo htmlspecialchars($step[1]); ?></div>
                                <?php } ?>
                            </div>
                        </div>
                        <?php } ?>
                    </div>
                </div>

                <div style="background:#e8f5e9;border-left:4px solid #4caf50;padding:12px 15px;border-radius:4px;margin-bottom:20px;font-size:13px;color:#2e7d32;">
                    <strong>💡 Tip:</strong> If Composer is not installed on your server, run this first in SSH:<br>
                    <div style="background:#263238;color:#aed581;padding:8px 12px;border-radius:4px;margin-top:8px;font-family:monospace;font-size:12px;">curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer</div>
                </div>

                <a href="/setup.php" style="display:block;text-align:center;background:linear-gradient(135deg,#667eea,#764ba2);color:white;padding:15px;border-radius:6px;font-size:16px;font-weight:600;text-decoration:none;margin-top:10px;">
                    ✓ I've Done This — Check Again
                </a>

            <?php } else { ?>
                <!-- exec() available: show install button -->
                <div class="info-box">
                    <h3>📦 Install Dependencies</h3>
                    <p>Click below to install all required PHP packages using Composer.</p>
                </div>

                <div class="requirements">
                    <h3>System Requirements</h3>
                    <div class="requirement">
                        <span class="requirement-icon success">✓</span>
                        PHP <?php echo PHP_VERSION; ?> (<?php echo PHP_VERSION_ID >= 80200 ? 'Compatible' : 'Requires >= 8.2'; ?>)
                    </div>
                    <div class="requirement">
                        <span class="requirement-icon success">✓</span>
                        Database Configuration (.env file created)
                    </div>
                    <div class="requirement">
                        <span class="requirement-icon <?php echo is_writable(__DIR__.'/storage') ? 'success' : 'error'; ?>">
                            <?php echo is_writable(__DIR__.'/storage') ? '✓' : '✗'; ?>
                        </span>
                        Storage Directory (<?php echo is_writable(__DIR__.'/storage') ? 'Writable' : 'Not writable'; ?>)
                    </div>
                    <div class="requirement">
                        <span class="requirement-icon success">✓</span>
                        PHP exec() (Available)
                    </div>
                </div>

                <?php if ($error) { ?>
                    <div class="alert alert-error">
                        <strong>⚠ Error:</strong><br>
                        <?php echo $error; ?>
                    </div>
                <?php } ?>

                <?php if (! empty($output)) { ?>
                    <div class="output-box">
                        <pre><?php echo htmlspecialchars(implode("\n", $output)); ?></pre>
                    </div>
                <?php } ?>

                <form method="POST" style="margin-top: 25px;">
                    <button type="submit" name="run_setup" value="1">
                        <?php echo empty($output) ? 'Install Dependencies' : 'Start Installation'; ?>
                    </button>
                </form>
            <?php } ?>
            
        <?php } else { ?>
            <!-- Step 3: Complete -->
            <div class="alert alert-success">
                <strong>✓ Setup Complete!</strong><br>
                Dependencies installed successfully. Redirecting to installer...
            </div>
            <div class="loader"></div>
            <p class="redirect-message">Redirecting to /install in 2 seconds...</p>
            <script>setTimeout(function(){ window.location.href = '/install'; }, 2000);</script>
        <?php } ?>
    </div>
</body>
</html>
