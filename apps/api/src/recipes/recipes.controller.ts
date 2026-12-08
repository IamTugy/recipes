import { Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Put, Req } from '@nestjs/common'
import { Request } from 'express'
import { ConfigService } from '@nestjs/config'
import { RecipesService } from './recipes.service'
import { ActivityLogService } from '../activity-log/activity-log.service'
import { UsersService } from '../users/users.service'
import { FollowsService } from '../follows/follows.service'
import { ReportsService } from '../reports/reports.service'
import { FriendsService } from '../friends/friends.service'
import { CookLogService } from '../cook-log/cook-log.service'
import { recipeDraftInputSchema, toGuestRecipe, type RecipeDraftInput } from '@recipes/contract'
import { GuestReadable } from '../auth/public.decorator'
import { ZodValidationPipe } from '../common/zod-validation.pipe'
import { UpdateRecipeImageDto } from './dto/update-recipe-image.dto'
import { DisputeDuplicateDto } from './dto/dispute-duplicate.dto'
import { ResolveDuplicateDisputeDto } from './dto/resolve-duplicate-dispute.dto'
import { CreateReportDto } from '../reports/dto/create-report.dto'

@Controller('recipes')
export class RecipesController {
  constructor(
    private readonly recipesService: RecipesService,
    private readonly activityLog: ActivityLogService,
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
    private readonly followsService: FollowsService,
    private readonly reportsService: ReportsService,
    private readonly friendsService: FriendsService,
    private readonly cookLog: CookLogService,
  ) {}

  private isAdmin(userId: string): boolean {
    return userId === this.config.get<string>('OWNER_USER_ID')
  }

  // Guests (no account) read the published cookbook too, through toGuestRecipe: no owner, no review trail.
  @GuestReadable()
  @Get()
  async findAll(@Req() req: Request & { userId?: string }) {
    const recipes = await this.recipesService.findAll()
    return req.userId ? recipes : recipes.map(recipe => toGuestRecipe({ recipe }))
  }

  @GuestReadable()
  @Get('trending')
  async trending(@Req() req: Request & { userId?: string }) {
    const ids = await this.activityLog.trendingIds()
    const found = await Promise.all(ids.map(id => this.recipesService.findById(id)))
    const recipes = found.filter((r): r is NonNullable<typeof r> => !!r)
    return req.userId ? recipes : recipes.map(recipe => toGuestRecipe({ recipe }))
  }

  // What the viewer and their friends cooked lately: each published recipe once, with who cooked it (the viewer first
  // as "me"). hasFriends lets the app tell "add friends" apart from "nobody cooked yet".
  @Get('friends-cooking')
  async friendsCooking(@Req() req: Request & { userId: string }) {
    const friendIds = await this.friendsService.friendIds({ userId: req.userId })
    const recent = await this.cookLog.recentByUsers({ userIds: [req.userId, ...friendIds] })
    const [recipes, profiles] = await Promise.all([
      Promise.all(recent.map(({ recipeId }) => this.recipesService.findById(recipeId))),
      this.usersService.profilesByIds(recent.flatMap(({ cooks }) => cooks.map(cook => cook.userId))),
    ])
    const items = recent.flatMap(({ cooks }, index) => {
      const recipe = recipes[index]
      if (!recipe) return []
      const byMeFirst = [...cooks].sort((a, b) => Number(b.userId === req.userId) - Number(a.userId === req.userId))
      return [{
        recipe,
        cooks: byMeFirst.map(({ userId, cookedAt }) => ({
          userId,
          name: profiles[userId]?.name ?? null,
          imageUrl: profiles[userId]?.imageUrl ?? null,
          isMe: userId === req.userId,
          cookedAt,
        })),
      }]
    })
    return { hasFriends: friendIds.length > 0, items }
  }

  @Get('mine')
  async findMine(@Req() req: Request & { userId: string }) {
    return this.recipesService.findMine(req.userId)
  }

  @Get('pending')
  async findPending(@Req() req: Request & { userId: string }) {
    return this.recipesService.findPending(req.userId)
  }

  @Get('following')
  async findFollowingFeed(@Req() req: Request & { userId: string }) {
    const followingIds = await this.followsService.followingIds(req.userId)
    return this.recipesService.findPublishedByOwners(followingIds)
  }

  @Get('chef/:userId')
  async chefProfile(@Param('userId') userId: string) {
    const [recipes, profiles, followerCount] = await Promise.all([
      this.recipesService.findPublishedByOwner(userId),
      this.usersService.profilesByIds([userId]),
      this.followsService.followerCount(userId),
    ])
    return { userId, name: profiles[userId]?.name ?? null, imageUrl: profiles[userId]?.imageUrl ?? null, recipes, followerCount }
  }

  // Public "in progress" feed - any signed-in user can see recent AI review
  // outcomes across everyone's recipes, not just their own.
  @Get('submissions')
  async listRecentSubmissions() {
    const recipes = await this.recipesService.listRecentSubmissions()
    const names = await this.usersService.namesByIds([...new Set(recipes.map(r => r.ownerId).filter((id): id is string => !!id))])
    return recipes.map(r => ({ ...r, ownerName: r.ownerId ? names[r.ownerId] ?? null : null }))
  }

  @Get('disputes')
  async listDuplicateDisputes(@Req() req: Request & { userId: string }) {
    if (!this.isAdmin(req.userId)) {
      throw new ForbiddenException('Only the app owner can view duplicate disputes')
    }
    const recipes = await this.recipesService.listDuplicateDisputes()
    return recipes.map(r => r.toObject())
  }

  @Get('public/:id')
  async findPublic(@Param('id') id: string) {
    const recipe = await this.recipesService.findById(id)
    if (!recipe) {
      throw new NotFoundException(`Recipe '${id}' not found`)
    }
    return recipe
  }

  // A guest gets only a published, visible recipe (never a draft, even by its id), as toGuestRecipe, and no view is logged.
  @GuestReadable()
  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: Request & { userId?: string }) {
    if (!req.userId) {
      const published = await this.recipesService.findById(id)
      if (!published) throw new NotFoundException(`Recipe '${id}' not found`)
      return toGuestRecipe({ recipe: published })
    }
    const recipe = await this.recipesService.findByIdForUser(id, req.userId, this.isAdmin(req.userId))
    if (!recipe) {
      throw new NotFoundException(`Recipe '${id}' not found`)
    }
    if (recipe.publishedRevision != null) {
      await this.activityLog.record(req.userId, recipe.id, 'recipe_viewed')
    }
    return recipe
  }

  @Get(':id/revisions')
  async listRevisions(@Param('id') id: string, @Req() req: Request & { userId: string }) {
    const includeDrafts = await this.recipesService.canViewDraftRevisions(id, req.userId, this.isAdmin(req.userId))
    return this.recipesService.listRevisions(id, includeDrafts)
  }

  @Post()
  async create(@Body(new ZodValidationPipe(recipeDraftInputSchema)) body: RecipeDraftInput, @Req() req: Request & { userId: string }) {
    const recipe = await this.recipesService.createDraft(req.userId, body)
    return recipe.toObject()
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(recipeDraftInputSchema)) body: RecipeDraftInput,
    @Req() req: Request & { userId: string },
  ) {
    const recipe = await this.recipesService.updateDraft(id, req.userId, this.isAdmin(req.userId), body)
    return recipe.toObject()
  }

  @Patch(':id/image')
  async updateImage(
    @Param('id') id: string,
    @Body() body: UpdateRecipeImageDto,
    @Req() req: Request & { userId: string },
  ) {
    const recipe = await this.recipesService.updateImage(id, req.userId, this.isAdmin(req.userId), body.image)
    return recipe.toObject()
  }

  @Post(':id/submit')
  async submit(@Param('id') id: string, @Req() req: Request & { userId: string }) {
    const recipe = await this.recipesService.submitForReview(id, req.userId, this.isAdmin(req.userId))
    return recipe.toObject()
  }

  @Post(':id/report')
  async report(
    @Param('id') id: string,
    @Body() body: CreateReportDto,
    @Req() req: Request & { userId: string },
  ) {
    await this.reportsService.create(id, req.userId, body.reason, body.message)
    await this.activityLog.record(req.userId, id, 'recipe_reported', { reason: body.reason })
    return { reported: true }
  }

  @Post(':id/dispute-duplicate')
  async disputeDuplicate(
    @Param('id') id: string,
    @Body() body: DisputeDuplicateDto,
    @Req() req: Request & { userId: string },
  ) {
    const recipe = await this.recipesService.disputeDuplicate(id, req.userId, this.isAdmin(req.userId), body.message)
    await this.activityLog.record(req.userId, id, 'recipe_duplicate_disputed')
    return recipe.toObject()
  }

  @Post(':id/dispute-duplicate/resolve')
  async resolveDuplicateDispute(
    @Param('id') id: string,
    @Body() body: ResolveDuplicateDisputeDto,
    @Req() req: Request & { userId: string },
  ) {
    if (!this.isAdmin(req.userId)) {
      throw new ForbiddenException('Only the app owner can resolve duplicate disputes')
    }
    const recipe = await this.recipesService.resolveDuplicateDispute(id, body.approve)
    await this.activityLog.record(req.userId, id, body.approve ? 'recipe_duplicate_dispute_approved' : 'recipe_duplicate_dispute_denied')
    return recipe.toObject()
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: Request & { userId: string }) {
    await this.recipesService.remove(id, req.userId, this.isAdmin(req.userId))
    return { deleted: true }
  }
}
