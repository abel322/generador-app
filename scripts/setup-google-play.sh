#!/bin/bash

# Setup script for Google Play API integration
# This script helps configure the Google Play Console authentication

set -e

echo "=========================================="
echo "Google Play API Integration Setup"
echo "=========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Fastlane is installed
echo "Checking Fastlane installation..."
if command -v fastlane &> /dev/null; then
    FASTLANE_VERSION=$(fastlane --version | head -n 1)
    echo -e "${GREEN}✓ Fastlane is installed: $FASTLANE_VERSION${NC}"
else
    echo -e "${RED}✗ Fastlane is not installed${NC}"
    echo ""
    echo "To install Fastlane:"
    echo "  1. Using RubyGems: gem install fastlane -NV"
    echo "  2. Using Homebrew (macOS): brew install fastlane"
    echo ""
    echo "For more information: https://docs.fastlane.tools/getting-started/ios/setup/"
    exit 1
fi

echo ""

# Check if service account JSON exists
SERVICE_ACCOUNT_PATH="./google-play-credentials.json"
if [ -f "$SERVICE_ACCOUNT_PATH" ]; then
    echo -e "${GREEN}✓ Service account JSON file found${NC}"
    
    # Validate JSON structure
    if jq empty "$SERVICE_ACCOUNT_PATH" 2>/dev/null; then
        echo -e "${GREEN}✓ JSON file is valid${NC}"
        
        # Check required fields
        REQUIRED_FIELDS=("type" "project_id" "private_key_id" "private_key" "client_email")
        ALL_PRESENT=true
        
        for field in "${REQUIRED_FIELDS[@]}"; do
            if ! jq -e ".$field" "$SERVICE_ACCOUNT_PATH" > /dev/null 2>&1; then
                echo -e "${RED}✗ Missing required field: $field${NC}"
                ALL_PRESENT=false
            fi
        done
        
        if [ "$ALL_PRESENT" = true ]; then
            echo -e "${GREEN}✓ All required fields present${NC}"
            
            # Display service account email
            SERVICE_EMAIL=$(jq -r '.client_email' "$SERVICE_ACCOUNT_PATH")
            echo -e "${GREEN}✓ Service account email: $SERVICE_EMAIL${NC}"
        else
            echo -e "${RED}✗ Service account JSON is incomplete${NC}"
            exit 1
        fi
    else
        echo -e "${RED}✗ Invalid JSON file${NC}"
        exit 1
    fi
else
    echo -e "${YELLOW}⚠ Service account JSON file not found${NC}"
    echo ""
    echo "Please follow these steps to create a service account:"
    echo ""
    echo "1. Go to Google Cloud Console: https://console.cloud.google.com/"
    echo "2. Create a new project or select an existing one"
    echo "3. Enable the Google Play Android Developer API"
    echo "4. Go to IAM & Admin > Service Accounts"
    echo "5. Create a new service account with 'Service Account User' role"
    echo "6. Create a JSON key for the service account"
    echo "7. Download the JSON file and save it as 'google-play-credentials.json'"
    echo "8. Link the service account in Google Play Console:"
    echo "   - Go to Settings > API access"
    echo "   - Link the service account"
    echo "   - Grant required permissions"
    echo ""
    exit 1
fi

echo ""

# Check .env file
if [ -f ".env" ]; then
    echo -e "${GREEN}✓ .env file found${NC}"
    
    if grep -q "GOOGLE_PLAY_SERVICE_ACCOUNT_JSON" .env; then
        echo -e "${GREEN}✓ GOOGLE_PLAY_SERVICE_ACCOUNT_JSON is configured${NC}"
    else
        echo -e "${YELLOW}⚠ GOOGLE_PLAY_SERVICE_ACCOUNT_JSON not found in .env${NC}"
        echo "Adding to .env file..."
        echo "" >> .env
        echo "# Google Play Console" >> .env
        echo "GOOGLE_PLAY_SERVICE_ACCOUNT_JSON=\"./google-play-credentials.json\"" >> .env
        echo -e "${GREEN}✓ Added to .env file${NC}"
    fi
else
    echo -e "${YELLOW}⚠ .env file not found${NC}"
    echo "Creating .env file from .env.example..."
    if [ -f ".env.example" ]; then
        cp .env.example .env
        echo -e "${GREEN}✓ Created .env file${NC}"
    else
        echo -e "${RED}✗ .env.example not found${NC}"
        exit 1
    fi
fi

echo ""

# Check .gitignore
if [ -f ".gitignore" ]; then
    if grep -q "google-play-credentials.json" .gitignore; then
        echo -e "${GREEN}✓ google-play-credentials.json is in .gitignore${NC}"
    else
        echo -e "${YELLOW}⚠ Adding google-play-credentials.json to .gitignore${NC}"
        echo "" >> .gitignore
        echo "# Google Play credentials" >> .gitignore
        echo "google-play-credentials.json" >> .gitignore
        echo -e "${GREEN}✓ Added to .gitignore${NC}"
    fi
fi

echo ""
echo "=========================================="
echo -e "${GREEN}Setup Complete!${NC}"
echo "=========================================="
echo ""
echo "Next steps:"
echo "1. Ensure your service account is linked in Google Play Console"
echo "2. Grant the following permissions to the service account:"
echo "   - Release apps to production"
echo "   - Manage store presence"
echo "   - View app information"
echo "3. Test the integration by running the publication service"
echo ""
echo "For more information, see: services/publication-service.README.md"
echo ""
