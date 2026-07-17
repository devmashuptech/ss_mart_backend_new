#!/bin/bash

# Deployment Build Script
# Run this script before deploying to shared hosting

echo "🚀 Starting production build..."
echo ""

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ Error: npm is not installed"
    echo "   Please install Node.js and npm first"
    exit 1
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing npm dependencies..."
    npm install
fi

# Build production assets
echo "🔨 Building production assets..."
npm run build

# Check if build was successful
if [ ! -d "public/build" ]; then
    echo "❌ Build failed - public/build directory not created"
    exit 1
fi

echo ""
echo "✅ Build completed successfully!"
echo ""
echo "📂 Built files are in: public/build"
echo ""
echo "Next steps:"
echo "1. git add public/build"
echo "2. git commit -m 'Build production assets'"
echo "3. git push origin main"
echo "4. Deploy to your server (git pull or FTP upload)"
echo "5. Visit https://yourdomain.com/setup.php"
echo ""
echo "📖 See DEPLOYMENT_GUIDE.md for detailed instructions"
