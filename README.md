# Rolecraft API

Backend API for Rolecraft, a constraint-driven CV and cover letter generation application. Built with Bun, Elysia, and Prisma.

## Features

- JWT-based authentication
- CV upload with Cloudinary integration
- CV parsing (PDF/DOCX)
- Job description analysis and keyword extraction
- CV-to-job matching with relevance scoring
- LLM-powered CV rewriting and cover letter generation
- ATS-friendly document export

## Tech Stack

- **Runtime**: [Bun](https://bun.sh)
- **Framework**: [Elysia](https://elysiajs.com)
- **Database**: PostgreSQL via [Prisma](https://prisma.io)
- **File Storage**: [Cloudinary](https://cloudinary.com)
- **LLM Provider**: Grok AI

## Setup

### Prerequisites

- Bun v1.3.4 or higher
- PostgreSQL database
- Cloudinary account
- Grok API key

### Installation

1. Clone the repository
2. Install dependencies:

```bash
bun install
```

3. Set up environment variables:

Create a `.env` file in the root directory with the following variables:

```
DATABASE_URL="postgresql://user:password@localhost:5432/rolecraft"
JWT_SECRET="your-jwt-secret"
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="your-api-key"
CLOUDINARY_API_SECRET="your-api-secret"
CLOUDINARY_UPLOAD_FOLDER="rolecraft"
GROK_API_KEY="your-grok-api-key"
WEB_ORIGIN="http://localhost:3020"
AI_PROVIDER="grok"
```

4. Generate Prisma client:

```bash
bun run prisma:generate
```

5. Run database migrations:

```bash
bun run prisma:migrate
```

### Running the API

#### Development

```bash
bun run dev
```

The API will be available at http://localhost:4200.

#### Production

```bash
bun run build
bun run start
```

## Testing

Run tests with:

```bash
bun test
```

## API Endpoints

### Authentication
- `POST /auth/register` - Register a new user
- `POST /auth/login` - Login and get JWT token

### User
- `GET /me` - Get current user info

### CV Management
- `POST /cvs/sign` - Get Cloudinary upload signature
- `POST /cvs` - Create CV record after upload
- `GET /cvs/:id` - Get CV details
- `POST /cvs/:id/parse` - Parse CV content

### Job Analysis
- `POST /jobs/analyze` - Analyze job description and match with CV

### Generation
- `POST /generate/rewrite` - Generate rewritten CV content
- `POST /generate/cover-letter` - Generate cover letter

### Export
- `GET /export/cv/:id` - Export CV as HTML/PDF
- `GET /export/cover-letter/:id` - Export cover letter as HTML/PDF

## Deployment

The API is configured for deployment on [Render](https://render.com) using the `render.yaml` blueprint.
