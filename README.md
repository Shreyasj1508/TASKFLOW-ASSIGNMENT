# TaskFlow - Team Task Manager

TaskFlow is a full-stack project management app built for small teams.  
It helps you organize projects, assign tasks, track progress, and collaborate with role-based permissions (Admin/Member).


## Key Features

### Authentication
- User signup and login
- JWT-based session authentication
- Password hashing with bcrypt
- Protected API routes

### Project Management  
- Create, edit, and delete projects
- View all projects where you are a member
- Project owner is automatically added as Admin

### Team and Roles
- Add/remove project members
- Assign role while adding member (`admin` or `member`)
- Role-based controls to protect project-level actions

### Task Management
- Create, update, and delete tasks
- Assign tasks to project members
- Track task status (`todo`, `in-progress`, `done`)
- Set priority (`low`, `medium`, `high`)
- Optional due date support
- Filter tasks by status and priority

### Dashboard
- Total project/task summary
- Status breakdown
- My assigned tasks
- Overdue task list
- Recent activity feed

### Validation and Data Integrity
- Request validation via `express-validator`
- Foreign key constraints enabled in SQLite
- Membership checks before task/project operations

---

## Role-Based Access (RBAC)

| Action | Admin | Member |
|---|---|---|
| View project and tasks | Yes | Yes |
| Update/delete project | Yes | No |
| Add/remove members | Yes | No |
| Create/update tasks | Yes | Yes |
| Delete task | Admin or task creator | Task creator only |

---
