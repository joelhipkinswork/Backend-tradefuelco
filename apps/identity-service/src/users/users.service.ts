import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma, type Prisma } from "@tradefuel/database";
import type { AuthUser, Paginated } from "@tradefuel/shared-types";
import { SessionsService } from "../auth/sessions.service";
import type { AdminUpdateUserDto, ListUsersQuery, UpdateProfileDto } from "./dto/users.dto";
import { toAuthUser } from "./user.presenter";

@Injectable()
export class UsersService {
  constructor(private readonly sessions: SessionsService) {}

  async get(id: string): Promise<AuthUser> {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("User not found");
    return toAuthUser(user);
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<AuthUser> {
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() || null }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
      },
    });
    return toAuthUser(user);
  }

  async list(query: ListUsersQuery): Promise<Paginated<AuthUser>> {
    const where: Prisma.UserWhereInput = {
      ...(query.role && { role: query.role }),
      ...(query.search && {
        OR: [
          { email: { contains: query.search, mode: "insensitive" } },
          { name: { contains: query.search, mode: "insensitive" } },
        ],
      }),
    };
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.user.count({ where }),
    ]);
    return { items: items.map(toAuthUser), total, page: query.page, pageSize: query.pageSize };
  }

  async adminUpdate(actorId: string, id: string, dto: AdminUpdateUserDto): Promise<AuthUser> {
    if (actorId === id && (dto.role !== undefined || dto.isActive === false)) {
      throw new BadRequestException("You can't change your own role or disable your own account");
    }
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("User not found");

    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() || null }),
        ...(dto.role !== undefined && { role: dto.role }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
    // A role change or disable takes effect at the next refresh (access tokens live 15 min).
    if (dto.isActive === false || (dto.role !== undefined && dto.role !== existing.role)) {
      await this.sessions.revokeAll(id);
    }
    return toAuthUser(user);
  }
}
