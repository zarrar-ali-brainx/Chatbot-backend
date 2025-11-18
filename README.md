# Chatbot Backend

A robust NestJS-based backend API for an AI-powered chatbot system with document-based RAG (Retrieval Augmented Generation) capabilities.

## Features

- 🔐 **JWT Authentication**: Secure user authentication and authorization
- 💬 **General Chat**: Direct conversations with OpenAI GPT models
- 📚 **RAG Chat**: Context-aware conversations using vector embeddings and document retrieval
- 📄 **Document Processing**: Upload and process documents (PDF, TXT, MD, DOCX)
- 🔍 **Vector Store**: PostgreSQL-based vector storage for semantic search
- 💾 **Session Management**: Persistent chat sessions and message history
- 🛡️ **Rate Limiting**: Built-in request throttling
- ✅ **Input Validation**: Request validation using class-validator

## Tech Stack

- **NestJS** - Progressive Node.js framework
- **TypeScript** - Type safety
- **PostgreSQL** - Relational database
- **TypeORM** - Object-Relational Mapping
- **OpenAI API** - AI chat and embeddings
- **LangChain** - LLM orchestration framework
- **Passport** - Authentication middleware
- **JWT** - JSON Web Tokens

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- PostgreSQL (v12 or higher)
- OpenAI API key

## Installation

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Set up the database:
```bash
# Create database
createdb chatbot_db

# Initialize database schema
psql -d chatbot_db -f init-db.sql
```

Or use the npm script:
```bash
npm run db:init
```

4. Create a `.env` file based on `env.example`:
```bash
cp env.example .env
```

5. Configure environment variables in `.env` (see [Environment Configuration](#environment-configuration) section below):
```env
# Database Configuration
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USERNAME=postgres
DATABASE_PASSWORD=your_password
DATABASE_NAME=chatbot_db

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d

# OpenAI Configuration
OPENAI_API_KEY=your-openai-api-key-here
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

# Application Configuration
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000

# File Upload Configuration
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=pdf,txt,md,docx

# Vector Store Configuration
VECTOR_DIMENSION=1536
CHUNK_SIZE=1000
CHUNK_OVERLAP=200
```

## Running the Application

### Development Mode
```bash
npm run start:dev
```

The application will start on `http://localhost:3000` (or the port specified in `.env`).

### Production Mode
```bash
# Build the application
npm run build

# Start in production mode
npm run start:prod
```

### Debug Mode
```bash
npm run start:debug
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login and get JWT token

### Chat
- `GET /api/chat/sessions` - Get all chat sessions for authenticated user
- `GET /api/chat/sessions/:id/messages` - Get messages for a session
- `POST /api/chat/general` - Send a general chat message
- `POST /api/chat/rag` - Send a RAG chat message
- `DELETE /api/chat/sessions/:id` - Delete a chat session

### Documents
- `GET /api/documents` - Get all documents for authenticated user
- `POST /api/documents/upload` - Upload a document
- `GET /api/documents/:id` - Get document details
- `DELETE /api/documents/:id` - Delete a document

### Users
- `GET /api/users/profile` - Get current user profile

## Project Structure

```
backend/
├── src/
│   ├── common/              # Shared utilities
│   │   ├── decorators/      # Custom decorators
│   │   ├── guards/          # Auth guards
│   │   └── interfaces/      # TypeScript interfaces
│   ├── config/              # Configuration files
│   │   ├── app.config.ts
│   │   └── database.config.ts
│   ├── entities/            # TypeORM entities
│   │   ├── user.entity.ts
│   │   ├── document.entity.ts
│   │   ├── document-chunk.entity.ts
│   │   ├── chat-session.entity.ts
│   │   └── chat-message.entity.ts
│   ├── modules/             # Feature modules
│   │   ├── auth/            # Authentication module
│   │   ├── users/           # User management
│   │   ├── documents/       # Document processing
│   │   ├── vector-store/    # Vector embeddings
│   │   └── chat/            # Chat functionality
│   ├── app.module.ts        # Root module
│   └── main.ts              # Application entry point
├── test/                    # E2E tests
├── dist/                    # Compiled output
├── docker-compose.yml       # Docker configuration
├── env.example             # Environment variables template
├── init-db.sql             # Database initialization
└── typeorm.config.ts       # TypeORM configuration
```

## Database Schema

### Users
- User accounts with email and hashed passwords

### Documents
- Uploaded documents with metadata
- Supports PDF, TXT, MD, DOCX formats

### Document Chunks
- Text chunks extracted from documents
- Vector embeddings for semantic search

### Chat Sessions
- User chat sessions with type (general/custom)
- Session metadata and timestamps

### Chat Messages
- Individual messages in chat sessions
- Role (user/assistant) and content

## Key Modules

### Auth Module
Handles user registration, login, and JWT token generation/validation.

### Chat Module
- **GeneralChatService**: Direct OpenAI API integration for general conversations
- **RagChatService**: RAG implementation using vector search and document context

### Documents Module
- Document upload and parsing
- Text extraction from various formats
- Chunking and embedding generation

### Vector Store Module
- Vector embedding generation using OpenAI
- Semantic search using PostgreSQL vector operations
- Similarity search for document retrieval

## Environment Configuration

The project includes an `env.example` file that serves as a template for all required environment variables. This file contains default values and placeholders for configuration.

### Using `.env.example`

1. Copy the example file to create your `.env`:
```bash
cp env.example .env
```

2. Edit the `.env` file with your actual values:
   - Replace `your-super-secret-jwt-key-here` with a strong, random JWT secret
   - Replace `your-openai-api-key-here` with your actual OpenAI API key
   - Update database credentials to match your PostgreSQL setup
   - Adjust other values as needed for your environment

### Environment Variables Reference

The `env.example` file includes the following configuration sections:

#### Database Configuration
- `DATABASE_HOST` - PostgreSQL host (default: `localhost`)
- `DATABASE_PORT` - PostgreSQL port (default: `5432`)
- `DATABASE_USERNAME` - Database username (default: `postgres`)
- `DATABASE_PASSWORD` - Database password
- `DATABASE_NAME` - Database name (default: `chatbot_db`)

#### JWT Configuration
- `JWT_SECRET` - Secret key for signing JWT tokens (⚠️ **Required**: Use a strong, random string)
- `JWT_EXPIRES_IN` - Token expiration time (default: `7d`)

#### OpenAI Configuration
- `OPENAI_API_KEY` - Your OpenAI API key (⚠️ **Required**)
- `OPENAI_MODEL` - Model for chat completions (default: `gpt-4o-mini`)
- `OPENAI_EMBEDDING_MODEL` - Model for embeddings (default: `text-embedding-3-small`)

#### Application Configuration
- `PORT` - Server port (default: `3000`)
- `NODE_ENV` - Environment mode (`development` or `production`)
- `FRONTEND_URL` - Frontend URL for CORS configuration

#### File Upload Configuration
- `MAX_FILE_SIZE` - Maximum file size in bytes (default: `10485760` = 10MB)
- `ALLOWED_FILE_TYPES` - Comma-separated list of allowed file types (default: `pdf,txt,md,docx`)

#### Vector Store Configuration
- `VECTOR_DIMENSION` - Dimension of embedding vectors (default: `1536` for OpenAI embeddings)
- `CHUNK_SIZE` - Size of text chunks for document processing (default: `1000`)
- `CHUNK_OVERLAP` - Overlap between chunks (default: `200`)


## Database Migrations

The project uses TypeORM for database management. To create migrations:

```bash
npm run typeorm migration:generate -- -n MigrationName
```

To run migrations:
```bash
npm run typeorm migration:run
```


## Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- Rate limiting (100 requests per minute)
- CORS configuration
- Protected routes with guards

## Development

### Code Formatting
```bash
npm run format
```

### Linting
```bash
npm run lint
```

### Building
```bash
npm run build
```

## Troubleshooting

### Database Connection Issues
- Verify PostgreSQL is running
- Check database credentials in `.env`
- Ensure database exists: `createdb chatbot_db`

### OpenAI API Issues
- Verify `OPENAI_API_KEY` is set correctly
- Check API quota and billing
- Ensure model names are correct

### Port Already in Use
- Change `PORT` in `.env` file
- Or kill the process using the port

## API Documentation

Once the server is running, you can access:
- Health check: `GET http://localhost:3000/api/health`
- API base: `http://localhost:3000/api`

## Contributing

1. Follow the existing code structure
2. Use TypeScript for type safety
3. Write tests for new features
4. Follow NestJS best practices
5. Update this README for significant changes

## License

UNLICENSED

