# Taleem360 Documentation

| | |
|---|---|
| Product version | 2.2.0 |
| Last updated | 2026-12-09 |
| Structure | Follows the phase model of the *Software Development Documentation and Architecture Guide*: each phase ends with signed-off documents |

## Phase 0: Idea and initiation
| Document | Status |
|---|---|
| [Project charter](00-idea/project-charter.md) | Ready for sign-off |
| [Business case](00-idea/business-case.md) | Ready for sign-off |
| [Stakeholder register](00-idea/stakeholder-register.md) | Complete |
| [Market survey](01-Market-Survey.md) | Complete |

## Phase 1: Requirements
| Document | Status |
|---|---|
| [Business requirements (BRD)](01-requirements/BRD.md) | Ready for sign-off |
| [Software requirements (SRS)](01-requirements/SRS.md): IDs used in tests | Ready for sign-off |
| [Use cases](01-requirements/use-cases.md) | Complete |
| [User stories and acceptance criteria](01-requirements/user-stories.md) | Complete |
| [RBAC matrix](01-requirements/rbac-matrix.md) | Generated from code |
| [Gap analysis](01-requirements/gap-analysis.md): wrong flows, missing features, research | Complete |
| [Glossary](01-requirements/glossary.md) | Complete |
| [Change request template](01-requirements/change-request-template.md) | Template |

## Phase 2: Planning
| Document | Status |
|---|---|
| [Statement of work](02-planning/SOW.md) | Ready for sign-off |
| [WBS and estimates](02-planning/wbs-and-estimates.md) | Complete |
| [Timeline and milestones](02-planning/timeline-and-milestones.md) | Complete |
| [Risk register](02-planning/risk-register.md) | Living document |
| [RACI and communication plan](02-planning/raci-and-communication.md) | Complete |
| [Decision log](02-planning/decision-log.md) | Living document |

## Phase 3: Design
| Document | Status |
|---|---|
| [Blueprint (product overview)](02-Blueprint.md) | Updated for 2.2 |
| [Software architecture (SAD)](03-design/SAD.md) | Complete |
| [Architecture decision records](03-design/adr/) | 7 accepted |
| [Database design and data dictionary](03-design/database.md) | Generated from `schema.sql` |
| [API design](03-design/api-design.md) and [OpenAPI 3.1](../apps/api/src/docs/openapi.yaml) | Complete; spec checked by tests |
| [Security and privacy](03-design/security.md) | Complete |
| [UI/UX](03-design/ui-ux.md) | Complete |
| [Multi-tenancy](architecture/multi-tenancy.md), [platform API](api/platform.md), [marketplace features](features/marketplace-and-superadmin.md) | Reference |

## Phase 4: Development
| Document | Status |
|---|---|
| [Contributing](../CONTRIBUTING.md) | Complete |
| [Git workflow](04-development/git-workflow.md) | Complete |
| [Coding standards](04-development/coding-standards.md) | Complete |
| [Definition of Done](04-development/definition-of-done.md) | Complete |
| [PR template](../.github/pull_request_template.md), [issue templates](../.github/ISSUE_TEMPLATE/), [Dependabot](../.github/dependabot.yml) | In place |

## Phase 5: Testing
| Document | Status |
|---|---|
| [Test strategy](05-testing/test-strategy.md) | Complete |
| [Test plan for 2.2](05-testing/test-plan.md) | Automated runs pass; manual checks pending |
| [Test cases and traceability matrix](05-testing/test-cases-and-traceability.md) | Complete |
| [UAT sign-off](05-testing/uat-signoff.md) | Template for pilot schools |

## Phase 6: Deployment
| Document | Status |
|---|---|
| [Environments and infrastructure](06-deployment/environments.md) | Complete |
| [CI/CD pipeline and rollback](06-deployment/ci-cd.md) | Complete |
| [Operations runbook](runbooks/operations.md) | Updated for 2.2 |
| [Go-live checklist](06-deployment/go-live-checklist.md) | To be completed before GA |
| [Release notes](06-deployment/release-notes.md) and [CHANGELOG](../CHANGELOG.md) | 2.2 |

## Phase 7: Maintenance
| Document | Status |
|---|---|
| [User manual](07-maintenance/user-manual.md) | Complete |
| [Administrator guide](07-maintenance/admin-guide.md) | Complete |
| [Monitoring and on-call](07-maintenance/monitoring-and-on-call.md) | Rota to fill in |
| [SLA (draft)](07-maintenance/sla.md) | Draft |
| [Postmortem template](07-maintenance/postmortem-template.md) | Template |
| [Handover pack](07-maintenance/handover.md) | Complete |
| [Roadmap](07-maintenance/roadmap.md) | Living document |
