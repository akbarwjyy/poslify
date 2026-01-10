# Poslify API Documentation

Dokumentasi lengkap untuk Poslify POS API.

## Files

| File | Description |
|------|-------------|
| [swagger.json](./swagger.json) | OpenAPI 3.0 specification (JSON format) |
| [swagger.yaml](./swagger.yaml) | OpenAPI 3.0 specification (YAML format) |
| [Poslify.postman_collection.json](./Poslify.postman_collection.json) | Postman collection for API testing |

## Quick Start 

### View Documentation

1. **Swagger UI Online**
   - Go to [Swagger Editor](https://editor.swagger.io/)
   - Import `swagger.yaml` or `swagger.json`

2. **Local Swagger UI**
   ```bash
   # Install swagger-ui-express (optional - for serving docs from app)
   npm install swagger-ui-express yamljs
   ```

### Base URL

```
http://localhost:3000
```

## API Endpoints

### Health Check
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Check server status |

### Authentication
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/register` | Register new user | No |
| POST | `/api/auth/login` | Login user | No |
| GET | `/api/auth/me` | Get current user | Yes |
| PATCH | `/api/auth/change-password` | Change password | Yes |

### Orders
| Method | Endpoint | Description | Auth | Roles |
|--------|----------|-------------|------|-------|
| POST | `/api/orders` | Create order | Yes | All |
| GET | `/api/orders` | List orders | Yes | All |
| GET | `/api/orders/:id` | Get order by ID | Yes | All |
| PATCH | `/api/orders/:id/pay` | Pay order | Yes | All |
| DELETE | `/api/orders/:id` | Cancel order | Yes | OWNER, ADMIN |

### Inventory
| Method | Endpoint | Description | Auth | Roles |
|--------|----------|-------------|------|-------|
| POST | `/api/inventories` | Add product to store | Yes | OWNER, ADMIN |
| GET | `/api/inventories` | List inventory | Yes | All |
| GET | `/api/inventories/:id` | Get inventory details | Yes | All |
| PATCH | `/api/inventories/:id` | Update alert limit | Yes | OWNER, ADMIN |
| POST | `/api/inventories/:id/add-stock` | Add stock | Yes | OWNER, ADMIN |
| POST | `/api/inventories/:id/adjust-stock` | Adjust stock | Yes | OWNER, ADMIN |

## Authentication

This API uses **JWT Bearer Token** authentication.

### Get Token
```bash
# Register or Login to get token
POST /api/auth/login
{
  "email": "owner@poslify.com",
  "password": "Owner123"
}
```

### Use Token
```bash
# Add to request headers
Authorization: Bearer <your-jwt-token>
```

## Testing with Postman

### Import Collection
1. Open Postman
2. Import → File → Select `swagger.json`
3. Postman will create a collection from the OpenAPI spec

### Environment Variables
Create environment with:
| Variable | Value |
|----------|-------|
| `base_url` | `http://localhost:3000` |
| `auth_token` | (from login response) |
| `store_id` | (from register/login response) |

## Typical Testing Flow

```mermaid
graph LR
    A[Register OWNER] --> B[Get Token + Store ID]
    B --> C[Create Products]
    C --> D[Add Inventory]
    D --> E[Create Order]
    E --> F[Pay Order]
    F --> G[Verify Stock Deducted]
```

1. **Register as OWNER** → Get token and store_id
2. **Create Products** → (requires Product API endpoints)
3. **Add Inventory** → (requires Inventory API endpoints)
4. **Create Order** → Status: PENDING
5. **Pay Order** → Status: PAID, stock deducted
6. **Verify** → Check inventory decreased

## Response Format

### Success Response
```json
{
  "success": true,
  "data": { ... }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": []
  }
}
```

## Related Files

- [POSTMAN_TESTING_GUIDE.md](../POSTMAN_TESTING_GUIDE.md) - Detailed Postman testing guide
- [prisma/schema.prisma](../prisma/schema.prisma) - Database schema
