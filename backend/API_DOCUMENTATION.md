# API Documentation (Go + PostgreSQL)

## 1. Overview
- Base URL: `http://localhost:8080`
- Prefix: `/api/v1`
- Content type: `application/json`
- Auth model: no JWT yet. Endpoints that need identity use query params: `role` and `userId`.

## 2. Quick Start

```bash
BASE_URL="http://localhost:8080"
API="$BASE_URL/api/v1"
```

Health check:

```bash
curl --location "$BASE_URL/health"
```

## 3. Seed Login Credentials

These are seeded in `backend/sql/002_seed.sql`:

- Manager
  - Email: `sarah.mitchell@witleisure.com`
  - Password: `Manager@123`
- Zookeeper
  - Email: `james.w@witleisure.com`
  - Password: `Zookeeper@123`

## 4. Standard Error Format

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Task payload validation failed.",
  "details": [
    {
      "field": "date",
      "message": "date and time must be now or in the future"
    }
  ]
}
```

### Error Codes
| Code | HTTP | Meaning |
|---|---:|---|
| `BAD_REQUEST` | 400 | Invalid request format/body. |
| `VALIDATION_ERROR` | 400 | Field/path/query validation failed. |
| `UNAUTHORIZED` | 401 | Invalid login credentials. |
| `NOT_FOUND` | 404 | Resource not found. |
| `CONFLICT` | 409 | Unique constraint conflict (example: duplicate email). |
| `INTERNAL_ERROR` | 500 | Unexpected server error. |

## 5. Endpoints

## 5.1 Health

### GET `/health`

```bash
curl --location "$BASE_URL/health"
```

## 5.2 Auth

### POST `/api/v1/auth/login`

```bash
curl --location "$API/auth/login" \
  --header "Content-Type: application/json" \
  --data '{
    "email": "sarah.mitchell@witleisure.com",
    "password": "Manager@123"
  }'
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid/missing payload fields
- `401 UNAUTHORIZED`: invalid email or password

## 5.3 Header Features

These endpoints support header search, notifications, and profile page.

### GET `/api/v1/search`
Query params:
- `role` (`manager` | `zookeeper`) required
- `userId` required
- `query` required
- `limit` optional (`1-20`, default `8`)

```bash
curl --location "$API/search?role=manager&userId=m1&query=lion&limit=8"
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid role/userId/limit

### GET `/api/v1/notifications`
Query params:
- `role` required
- `userId` required

```bash
curl --location "$API/notifications?role=manager&userId=m1"
```

Possible errors:
- `400 VALIDATION_ERROR`: missing role/userId

### POST `/api/v1/notifications/read-all`
Query params:
- `role` required
- `userId` required

```bash
curl --location --request POST "$API/notifications/read-all?role=manager&userId=m1"
```

Possible errors:
- `400 VALIDATION_ERROR`: missing role/userId

### POST `/api/v1/notifications/{id}/read`
Query params:
- `role` required
- `userId` required

```bash
curl --location --request POST "$API/notifications/n1/read?role=manager&userId=m1"
```

Possible errors:
- `400 VALIDATION_ERROR`: missing `id`/role/userId
- `404 NOT_FOUND`: notification not found

### GET `/api/v1/profile`
Query params:
- `role` required
- `userId` required

```bash
curl --location "$API/profile?role=manager&userId=m1"
```

Possible errors:
- `400 VALIDATION_ERROR`: missing role/userId
- `404 NOT_FOUND`: profile not found

### PUT `/api/v1/profile`
Query params:
- `role` required
- `userId` required

Manager payload example:

```bash
curl --location --request PUT "$API/profile?role=manager&userId=m1" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "Dr. Sarah Mitchell",
    "phone": "+62 812-2000-0101",
    "department": "Mini Zoo Operations"
  }'
```

Zookeeper payload example:

```bash
curl --location --request PUT "$API/profile?role=zookeeper&userId=zk1" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "James Wilson",
    "phone": "+62 812-2000-1101",
    "specialization": "Large Mammals"
  }'
```

Possible errors:
- `400 VALIDATION_ERROR`: missing/invalid required fields
- `404 NOT_FOUND`: profile not found

## 5.4 Dashboard

### GET `/api/v1/dashboard/summary`
Optional query: `date=YYYY-MM-DD`

```bash
curl --location "$API/dashboard/summary?date=2026-02-16"
```

### GET `/api/v1/dashboard/weekly`
Optional query: `referenceDate=YYYY-MM-DD`

```bash
curl --location "$API/dashboard/weekly?referenceDate=2026-02-16"
```

### GET `/api/v1/dashboard/activities`
Optional query: `date=YYYY-MM-DD`

```bash
curl --location "$API/dashboard/activities?date=2026-02-16"
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid date format

## 5.5 Managers

### GET `/api/v1/managers`
```bash
curl --location "$API/managers"
```

### POST `/api/v1/managers`
```bash
curl --location "$API/managers" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "New Manager",
    "email": "new.manager@witleisure.com",
    "phone": "+62 812-2000-9999",
    "department": "Operations",
    "status": "active"
  }'
```

### PUT `/api/v1/managers/{id}`
```bash
curl --location --request PUT "$API/managers/m1" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "Dr. Sarah Mitchell",
    "email": "sarah.mitchell@witleisure.com",
    "phone": "+62 812-2000-0101",
    "department": "Mini Zoo Operations",
    "status": "active"
  }'
```

### DELETE `/api/v1/managers/{id}`
```bash
curl --location --request DELETE "$API/managers/m2"
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid payload/params
- `409 CONFLICT`: duplicate email

## 5.6 Zookeepers

### GET `/api/v1/zookeepers`
```bash
curl --location "$API/zookeepers"
```

### POST `/api/v1/zookeepers`
```bash
curl --location "$API/zookeepers" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "New Keeper",
    "email": "new.keeper@witleisure.com",
    "phone": "+62 812-2000-9998",
    "specialization": "Reptiles",
    "status": "active"
  }'
```

### PUT `/api/v1/zookeepers/{id}`
```bash
curl --location --request PUT "$API/zookeepers/zk1" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "James Wilson",
    "email": "james.w@witleisure.com",
    "phone": "+62 812-2000-1101",
    "specialization": "Large Mammals",
    "status": "active"
  }'
```

### DELETE `/api/v1/zookeepers/{id}`
```bash
curl --location --request DELETE "$API/zookeepers/zk4"
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid payload/params
- `409 CONFLICT`: duplicate email

## 5.7 Cages

### GET `/api/v1/cages`
```bash
curl --location "$API/cages"
```

### POST `/api/v1/cages`
```bash
curl --location "$API/cages" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "New Cage",
    "zone": "Main Park",
    "capacity": 10,
    "currentOccupancy": 3,
    "status": "active"
  }'
```

### PUT `/api/v1/cages/{id}`
```bash
curl --location --request PUT "$API/cages/c1" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "Savanna Enclosure",
    "zone": "Main Park - Africa Zone",
    "capacity": 8,
    "currentOccupancy": 5,
    "status": "active"
  }'
```

### DELETE `/api/v1/cages/{id}`
```bash
curl --location --request DELETE "$API/cages/c5"
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid payload/params

## 5.8 Animals

### GET `/api/v1/animals`
```bash
curl --location "$API/animals"
```

### POST `/api/v1/animals`
```bash
curl --location "$API/animals" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "New Animal",
    "species": "Tiger",
    "cageId": "c6",
    "age": 4,
    "healthStatus": "healthy",
    "gender": "female"
  }'
```

### PUT `/api/v1/animals/{id}`
```bash
curl --location --request PUT "$API/animals/a1" \
  --header "Content-Type: application/json" \
  --data '{
    "name": "Kibo",
    "species": "African Elephant",
    "cageId": "c1",
    "age": 12,
    "healthStatus": "healthy",
    "gender": "male"
  }'
```

### DELETE `/api/v1/animals/{id}`
```bash
curl --location --request DELETE "$API/animals/a9"
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid payload/params

## 5.9 Tasks

### GET `/api/v1/tasks`
Optional query:
- `search`
- `status` (`pending|completed|overdue|all`)
- `assignedTo`
- `dateFrom` (`YYYY-MM-DD`)
- `dateTo` (`YYYY-MM-DD`)

```bash
curl --location "$API/tasks?search=feed&status=pending&assignedTo=zk1&dateFrom=2026-02-15&dateTo=2026-02-20"
```

### POST `/api/v1/tasks`
```bash
curl --location "$API/tasks" \
  --header "Content-Type: application/json" \
  --data '{
    "title": "Morning Feed",
    "description": "Feed lion group A.",
    "assignedTo": "zk1",
    "date": "2026-02-19",
    "time": "07:00",
    "priority": "high",
    "type": "repetitive",
    "repeatDays": ["Mon", "Wed", "Fri"],
    "cageId": "c6",
    "animalId": "a8"
  }'
```

### POST `/api/v1/tasks/{id}/complete`
```bash
curl --location "$API/tasks/t3/complete" \
  --header "Content-Type: application/json" \
  --data '{
    "notes": "Done and checked."
  }'
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid payload/filter/date-time/enum
- `404 NOT_FOUND`: task not found

## 5.10 Reports

### GET `/api/v1/reports`
Optional query:
- `zookeeperId`
- `dateFrom` (`YYYY-MM-DD`)
- `dateTo` (`YYYY-MM-DD`)

```bash
curl --location "$API/reports?zookeeperId=zk1&dateFrom=2026-02-15&dateTo=2026-02-20"
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid filter format

## 5.11 Schedule

### GET `/api/v1/schedule/{zookeeperId}`

```bash
curl --location "$API/schedule/zk1"
```

Possible errors:
- `400 VALIDATION_ERROR`: invalid `zookeeperId`

## 6. Postman Usage
1. Copy any cURL command from this document.
2. In Postman, click **Import** -> **Raw text**.
3. Paste cURL and click **Import**.
4. Save request to your collection.
