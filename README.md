# Laravel + React Starter Kit

## Introduction

Our React starter kit provides a robust, modern starting point for building Laravel applications with a React frontend using [Inertia](https://inertiajs.com).

Inertia allows you to build modern, single-page React applications using classic server-side routing and controllers. This lets you enjoy the frontend power of React combined with the incredible backend productivity of Laravel and lightning-fast Vite compilation.

This React starter kit utilizes React 19, TypeScript, Tailwind, and the [shadcn/ui](https://ui.shadcn.com) and [radix-ui](https://www.radix-ui.com) component libraries.

## Installation

### Prerequisites

- PHP >= 8.2
- Composer (installed on server)
- Node.js & npm/yarn (for development)
- MySQL/MariaDB database

### Deployment Methods

Choose the method that fits your environment:

---

#### **Method 1: Production Deployment (Web-Based Setup)**

Perfect for deploying to a production server without terminal access.

1. **Deploy your code**

    ```bash
    git clone <repository-url>
    # or git pull to update existing installation
    ```

2. **Configure environment**
    - Copy `.env.example` to `.env`
    - Edit `.env` with your database credentials:
        ```
        DB_CONNECTION=mysql
        DB_HOST=127.0.0.1
        DB_PORT=3306
        DB_DATABASE=your_database_name
        DB_USERNAME=your_database_user
        DB_PASSWORD=your_database_password
        ```

3. **Run web-based setup**

    Navigate to: `http://your-domain/setup.php`

    This will:
    - Check system requirements
    - Run `composer install` automatically
    - Install all PHP dependencies
    - Redirect to the main installer

4. **Complete installation**

    You'll be redirected to: `http://your-domain/install`

    The installer will guide you through:
    - Database migrations
    - Super admin account creation
    - Application settings configuration
    - Initial data seeding
    - Subscription setup

    See [INSTALLER_FLOW.md](INSTALLER_FLOW.md) for detailed steps.

---

#### **Method 2: Development Setup (CLI-Based)**

For local development or when you have terminal/SSH access.

1. **Clone the repository**

    ```bash
    git clone <repository-url>
    cd ecom_ai_raintech
    ```

2. **Install dependencies**

    ```bash
    composer install
    npm install
    ```

3. **Configure environment**

    ```bash
    cp .env.example .env
    php artisan key:generate
    ```

    Edit `.env` with your database credentials.

4. **Set permissions**

    ```bash
    chmod -R 775 storage bootstrap/cache
    ```

5. **Build frontend**

    ```bash
    npm run build
    # or for development: npm run dev
    ```

6. **Run installer**

    Start server: `php artisan serve`

    Navigate to: `http://localhost:8000/install`

---

## Shared Hosting Deployment

**Important:** Shared hosting doesn't support Node.js, so you must build assets locally first.

### Quick Deployment Steps:

1. **Build assets locally:**

    ```bash
    npm run build
    ```

2. **Commit built files:**

    ```bash
    git add public/build
    git commit -m "Build production assets"
    git push
    ```

3. **Deploy to server** (via git pull or FTP upload)

4. **Visit:** `https://yourdomain.com/setup.php`

5. **Follow the 3-step wizard** to complete installation

📖 **For detailed deployment instructions, see [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)**

---

## Official Documentation

Documentation for all Laravel starter kits can be found on the [Laravel website](https://laravel.com/docs/starter-kits).

## Contributing

Thank you for considering contributing to our starter kit! The contribution guide can be found in the [Laravel documentation](https://laravel.com/docs/contributions).

## Code of Conduct

In order to ensure that the Laravel community is welcoming to all, please review and abide by the [Code of Conduct](https://laravel.com/docs/contributions#code-of-conduct).

## License

The Laravel + React starter kit is open-sourced software licensed under the MIT license.
