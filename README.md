# Secret Santa, Sorted

A Secret Santa organiser where the privacy is real: exclusions are respected, wishlists are only visible to the person who drew you, the organiser cannot see who drew whom, and a late dropout only changes the picks of the people it must.

Built for **WeMakeDevs × AWS Winter Hacks 2026** (idea: "Secret Santa, Sorted").

## The two hard parts

**1. A valid draw with off-limits pairs.** `amplify/functions/draw/logic.ts` builds the allowed graph (no self-pairs, no excluded pairs) and finds a full permutation with randomised backtracking, most-constrained givers first. If no valid draw exists it says so ("too many exclusions") instead of looping.

**2. A late dropout without revealing assignments.** If X drops, X's giver G takes over X's recipient R, and only G sees a new name. If G→R is forbidden, G swaps with one other pair A→B so that G→B and A→R are both allowed, and only G and A are affected. If no local fix exists, the organiser can use "Reset and redraw". Affected people see a "your pick changed" notice; nobody else learns anything.

## Privacy design

The database tables are written **only by one Lambda** (`allow.resource`). Clients get read-only `owner()` rules, and the Lambda creates rows with no owner, so no signed-in user can read or write them directly. The browser has a single authenticated mutation, `santa`. The Lambda returns each caller:
- the member names (no pairs),
- their own wishlist,
- **only their own recipient** and that recipient's wishlist.

There is no API path that returns another person's pair, including for the organiser.

## AWS services

| Service | Use |
|---|---|
| Amazon Cognito | Email sign-in |
| AWS AppSync | Authenticated GraphQL entry point (`santa` mutation) |
| AWS Lambda | Draw, dropout, and all authorisation logic |
| Amazon DynamoDB | Groups, members, exclusions, assignments |
| AWS Amplify Hosting | Build, deploy, public URL |

Backend defined with Amplify Gen 2 (`amplify/`).

## Tests

```
npm install
npm test
```

Needs 5 or more people once you add exclusions (with 3 or 4 people a single exclusion can make the draw impossible, and the app says so). Covers 1,000 random draws (all valid), the infeasible case, and 500 random dropouts (still valid, at most two people changed, everyone else untouched).

## Run it

1. Push this repo to GitHub.
2. In the AWS Amplify console, create an app from the repo. `amplify.yml` builds the backend and the frontend.
3. Open the generated URL, sign up, create a group, share the code.

## Secret chat

After the draw, a Santa and their giftee can message each other anonymously. The Lambda is the only thing that maps a message to a person: the giftee sees "Your Secret Santa" with no id or name, the organiser cannot read any chat, and a dropout or swap never reveals who the new Santa is. Chat is wiped only on redraw or group delete. The pure thread-building logic is unit tested.

## Team

Team JOBPLEASE: Uday Meena, Vaibhav Chauhan, Dhruv Shetty and Shashank Katiyar. Built for the WeMakeDevs x AWS Winter Hacks.

Live app: https://master.d16nxj87yj4hjw.amplifyapp.com
