import { AppDataSource } from "../config.js";
import { Job } from "../entities/Job.js";
import { Contract } from "../entities/Contract.js";
import { Profile } from "../entities/Profile.js";
import { Payments } from "../entities/Payments.js";
import type {
  jobsCreationRequestSchema,
  paymentResponseSchema
} from "../../config/schemas.js";
import { In } from "typeorm";
import { ConflictError, NotFoundError } from "../../middlewares/errors.js";
const getJobRepository = () => AppDataSource.getRepository(Job);

export async function createJob(
  body: jobsCreationRequestSchema,
  contractId: string
) {
  const newjob = new Job();
  newjob.description = body.description;
  newjob.price = body.price;
  newjob.contract = Object.assign(new Contract(), {
    id: contractId
  });

  return await getJobRepository().save(newjob);
}

export async function findJobs(ids: string[]) {
  const jobs = await getJobRepository().find({
    where: { contractId: In(ids) }
  });
  return jobs;
}

export async function findUnpaidJobs(ids: string[]) {
  const jobs = await getJobRepository().find({
    where: { contractId: In(ids), paid: false }
  });
  return jobs;
}

export async function findJobForClient(jobId: string, userId: string) {
  const job = await getJobRepository().findOne({
    where: {
      id: jobId,
      contract: {
        clientId: userId
      }
    },
    relations: {
      contract: {
        client: true,
        contractor: true
      }
    }
  });
  return job;
}

export async function payJob(job: Job): Promise<paymentResponseSchema> {
  const newPayment = new Payments();
  const paymentResponse = await AppDataSource.transaction(
    async (transactionalEntityManager) => {
      const lockedJob = await transactionalEntityManager.findOne(Job, {
        where: { id: job.id },
        relations: {
          contract: {
            client: true,
            contractor: true
          }
        },
        lock: { mode: "pessimistic_write" }
      });

      if (!lockedJob) {
        throw new NotFoundError("Job not found");
      }
      if (lockedJob.paid) {
        throw new ConflictError("Job already paid");
      }

      const payer = await transactionalEntityManager.findOne(Profile, {
        where: { id: lockedJob.contract.clientId },
        lock: { mode: "pessimistic_write" }
      });
      const receiver = await transactionalEntityManager.findOne(Profile, {
        where: { id: lockedJob.contract.contractorId },
        lock: { mode: "pessimistic_write" }
      });

      if (!payer || !receiver) {
        throw new NotFoundError("Payment profile not found");
      }
      if (lockedJob.price > payer.balance) {
        throw new ConflictError("Insufficient funds");
      }

      newPayment.jobId = lockedJob.id;
      newPayment.payerId = payer.id;
      newPayment.receiverId = receiver.id;
      newPayment.payment = lockedJob.price;

      const payerBalance = payer.balance - lockedJob.price;

      await transactionalEntityManager.update(
        Profile,
        { id: payer.id },
        { balance: payerBalance }
      );
      await transactionalEntityManager.update(
        Profile,
        { id: receiver.id },
        { balance: receiver.balance + lockedJob.price }
      );
      await transactionalEntityManager.update(
        Job,
        { id: lockedJob.id },
        { paid: true, paymentDate: new Date() }
      );
      newPayment.status = "completed";

      const payment = await transactionalEntityManager.save(
        Payments,
        newPayment
      );

      const response: paymentResponseSchema = {
        paymentId: payment.id,
        jobId: payment.jobId,
        amountPaid: payment.payment,
        payerBalance
      };

      return response;
    }
  );

  return paymentResponse;
}
