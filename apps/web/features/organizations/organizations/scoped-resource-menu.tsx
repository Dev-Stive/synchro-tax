'use client';

/**
 * Menu à vues successives pour parcourir les ressources d'une organisation.
 * Les sections, domaines et ressources remplacent le contenu du même menu,
 * sans ouvrir des sous-menus en cascade. Le changement de niveau reprend le
 * swipe horizontal directionnel du menu utilisateur.
 */

import { useState } from 'react';
import {
  ArrowLeft01Icon,
  BookOpen01Icon,
  Building03Icon,
  CalculatorIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FileValidationIcon,
  FolderOpenIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslations } from 'next-intl';

import { Button } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';

import { useRouter } from '@/i18n/navigation';

import {
  findOrganizationResource,
  findOrganizationResourceGroup,
  ORGANIZATION_RESOURCE_SECTIONS,
  organizationScopedResourceHref,
  type OrganizationResourceGroupKey,
  type OrganizationResourceId,
  type OrganizationResourceSection,
} from './scoped-resource-catalog';

const SECTION_ICONS: Record<OrganizationResourceSection, IconSvgElement> = {
  organization: Building03Icon,
  finance: CalculatorIcon,
  operations: BookOpen01Icon,
  oversight: FileValidationIcon,
};

type MenuView = 'sections' | 'groups' | 'resources';
type ResourceMenuVariant = 'scope' | 'action';

const SWIPE_TRANSITION = {
  x: { duration: 0.24, ease: [0.32, 0.72, 0, 1] as const },
  opacity: { duration: 0.15, ease: 'easeOut' as const },
};

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? '100%' : '-100%',
    opacity: 0,
  }),
  center: { x: 0, opacity: 1 },
  exit: (direction: number) => ({
    x: direction > 0 ? '-100%' : '100%',
    opacity: 0,
  }),
};

export interface OrganizationScopedResourceMenuProps {
  organizationId: string;
  variant: ResourceMenuVariant;
  currentResourceId?: OrganizationResourceId;
  onResourceSelect?: (resourceId: OrganizationResourceId) => void;
}

/**
 * Rend le même sélecteur pour l'en-tête scoppé et le menu d'une ligne
 * d'organisation.
 *
 * @param props Organisation propriétaire et mode de présentation du déclencheur.
 * @returns Menu à trois niveaux navigable dans un seul panneau.
 */
export function OrganizationScopedResourceMenu({
  organizationId,
  variant,
  currentResourceId,
  onResourceSelect,
}: OrganizationScopedResourceMenuProps) {
  const t = useTranslations('admin.organizationAudits.scopedResourceCatalog');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<MenuView>('sections');
  const [direction, setDirection] = useState(1);
  const [sectionKey, setSectionKey] = useState<OrganizationResourceSection | null>(null);
  const [groupKey, setGroupKey] = useState<OrganizationResourceGroupKey | null>(null);

  const navigateToView = (nextView: MenuView, nextDirection: number) => {
    setDirection(nextDirection);
    setView(nextView);
  };

  const selectedGroup = currentResourceId ? findOrganizationResource(currentResourceId) : undefined;
  const selectedTitle = currentResourceId
    ? t(`resources.${currentResourceId}.title`)
    : t('menu.open');

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setView('sections');
      setDirection(1);
      setSectionKey(null);
      setGroupKey(null);
    }
  };

  const handleSelectResource = (resourceId: OrganizationResourceId) => {
    setOpen(false);
    onResourceSelect?.(resourceId);
    if (!onResourceSelect) {
      router.push(organizationScopedResourceHref(organizationId, resourceId));
    }
  };

  const activeSection = ORGANIZATION_RESOURCE_SECTIONS.find(
    (section) => section.key === sectionKey,
  );
  const activeGroup = groupKey ? findOrganizationResourceGroup(groupKey) : undefined;

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant={variant === 'scope' ? 'outline' : 'ghost'}
            size={variant === 'scope' ? 'default' : 'icon'}
            onClick={(event) => event.stopPropagation()}
            aria-label={variant === 'scope' ? t('menu.open') : t('menu.openForOrganization')}
            title={variant === 'action' ? t('menu.openForOrganization') : undefined}
            className={
              variant === 'scope' ? 'h-10 w-full justify-between gap-2 sm:w-72' : 'size-8 shrink-0'
            }
          >
            <span className="flex min-w-0 items-center gap-2">
              <HugeiconsIcon
                icon={selectedGroup?.icon ?? FolderOpenIcon}
                className="size-4 shrink-0"
                aria-hidden
              />
              {variant === 'scope' && <span className="truncate">{selectedTitle}</span>}
            </span>
            {variant === 'scope' && (
              <HugeiconsIcon icon={ChevronDownIcon} className="size-4 shrink-0" aria-hidden />
            )}
          </Button>
        }
      />
      <DropdownMenuContent
        align="end"
        onClick={(event) => event.stopPropagation()}
        className="w-80 max-w-[calc(100vw-2rem)] overflow-y-auto overflow-x-hidden overscroll-contain p-1.5"
      >
        <div className="relative">
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            {view === 'sections' && (
              <motion.div
                key="sections"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={SWIPE_TRANSITION}
                className="w-full min-w-0"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t('menu.sectionsTitle')}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {ORGANIZATION_RESOURCE_SECTIONS.map((section) => (
                    <DropdownMenuItem
                      key={section.key}
                      closeOnClick={false}
                      className="min-h-12 gap-3 px-2.5 py-2"
                      onClick={() => {
                        setSectionKey(section.key);
                        navigateToView('groups', 1);
                      }}
                    >
                      <span className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
                        <HugeiconsIcon
                          icon={SECTION_ICONS[section.key]}
                          className="size-4"
                          aria-hidden
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {t(`sections.${section.key}.title`)}
                        </span>
                        <span className="text-muted-foreground block truncate text-xs">
                          {t(`sections.${section.key}.description`)}
                        </span>
                      </span>
                      <HugeiconsIcon
                        icon={ChevronRightIcon}
                        className="text-muted-foreground size-4 shrink-0"
                        aria-hidden
                      />
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </motion.div>
            )}

            {view === 'groups' && activeSection && (
              <motion.div
                key="groups"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={SWIPE_TRANSITION}
                className="w-full min-w-0"
              >
                <DropdownMenuItem
                  closeOnClick={false}
                  className="min-h-10 gap-2 px-2.5 py-2"
                  onClick={() => navigateToView('sections', -1)}
                >
                  <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden />
                  {t('menu.backToSections')}
                </DropdownMenuItem>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t(`sections.${activeSection.key}.title`)}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {activeSection.groups.map((key) => {
                    const group = findOrganizationResourceGroup(key);
                    if (!group) return null;

                    return (
                      <DropdownMenuItem
                        key={group.key}
                        closeOnClick={false}
                        className="min-h-12 gap-3 px-2.5 py-2"
                        onClick={() => {
                          setGroupKey(group.key);
                          navigateToView('resources', 1);
                        }}
                      >
                        <span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
                          <HugeiconsIcon icon={group.icon} className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {t(`groups.${group.key}.title`)}
                          </span>
                          <span className="text-muted-foreground block truncate text-xs">
                            {t(`groups.${group.key}.description`)}
                          </span>
                        </span>
                        <HugeiconsIcon
                          icon={ChevronRightIcon}
                          className="text-muted-foreground size-4 shrink-0"
                          aria-hidden
                        />
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuGroup>
              </motion.div>
            )}

            {view === 'resources' && activeGroup && (
              <motion.div
                key="resources"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={SWIPE_TRANSITION}
                className="w-full min-w-0"
              >
                <DropdownMenuItem
                  closeOnClick={false}
                  className="min-h-10 gap-2 px-2.5 py-2"
                  onClick={() => navigateToView('groups', -1)}
                >
                  <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden />
                  {t('menu.backToGroups')}
                </DropdownMenuItem>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t(`groups.${activeGroup.key}.title`)}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {activeGroup.resources.map((resourceId) => (
                    <DropdownMenuItem
                      key={resourceId}
                      className="min-h-10 gap-2.5 whitespace-normal px-2.5 py-2 text-sm"
                      onClick={() => handleSelectResource(resourceId)}
                      aria-current={resourceId === currentResourceId ? 'page' : undefined}
                    >
                      <HugeiconsIcon
                        icon={activeGroup.icon}
                        className="size-4 shrink-0"
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">{t(`resources.${resourceId}.title`)}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
